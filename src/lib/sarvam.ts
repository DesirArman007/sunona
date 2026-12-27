import { sanitizeArtifact, type HeirloomArtifact } from "@/lib/artifact";

const SARVAM_API_KEY = process.env.SARVAM_API_KEY!;

const LANGUAGE_NAMES: Record<string, string> = {
    "hi-IN": "Hindi",
    "bn-IN": "Bengali",
    "ta-IN": "Tamil",
    "te-IN": "Telugu",
    "mr-IN": "Marathi",
    "gu-IN": "Gujarati",
    "kn-IN": "Kannada",
    "ml-IN": "Malayalam",
    "pa-IN": "Punjabi",
    "od-IN": "Odia",
};

const BULBUL_SPEAKERS: Record<string, string> = {
    "en-IN": "sanchita_en_companion",
    "hi-IN": "roopa_hi_companion",
    "bn-IN": "roopa_bn_conversational",
    "ta-IN": "meenakshi_ta_narration",
    "te-IN": "sravani_te_companion",
    "mr-IN": "ishita_mr_conversational",
    "gu-IN": "pooja_gu_conversational",
    "kn-IN": "chaitra_kn_conversation",
    "ml-IN": "anagha_ml_companion",
    "pa-IN": "anand_pa_conversation",
    "od-IN": "rashmita_or_companion",
};

// 1. Saaras v4 — Speech to Text
export async function transcribeWithSaaras(
    audioFile: File,
    languageCode: string
): Promise<string> {
    const cleanMimeType = (audioFile.type || "audio/webm").split(";")[0];
    const cleanFile = new File(
        [await audioFile.arrayBuffer()],
        audioFile.name || "recording.webm",
        { type: cleanMimeType }
    );

    const formData = new FormData();
    formData.append("file", cleanFile);
    formData.append("model", "saaras:v4");
    formData.append("mode", "transcribe");
    formData.append("language_code", languageCode);

    const res = await fetch("https://api.sarvam.ai/speech-to-text", {
        method: "POST",
        headers: {
            "api-subscription-key": SARVAM_API_KEY,
        },
        body: formData,
    });

    if (!res.ok) {
        const err = await res.text();
        throw new Error(`Saaras STT failed (${res.status}): ${err}`);
    }

    const data = await res.json();
    return data.transcript ?? "";
}

const HINDI_FAMILY_TERMS: Record<string, string> = {
    sister: "दीदी",
    brother: "भैया",
    mummy: "मम्मी",
    mom: "मम्मी",
    mother: "मम्मी",
    papa: "पापा",
    dad: "पापा",
    father: "पापा",
    dadi: "दादी",
    dada: "दादा",
    nani: "नानी",
    nana: "नाना",
};

const SIBLING_RELATIONS = new Set(["sister", "brother", "didi", "bhaiya", "दीदी", "भैया"]);

function getFamilyAddress(elderName: string, languageCode: string): string {
    if (languageCode === "hi-IN") {
        const mapped = HINDI_FAMILY_TERMS[elderName.trim().toLowerCase()];
        if (mapped) return mapped;
    }
    return elderName;
}

// 2. Sarvam 105B Conversations — Warm Interviewer with Session Caching
export async function generateInterviewerReply({
    elderName,
    promptTopic,
    languageCode,
    history,
    sessionId,
    isOpening = false,
    parentContext,
}: {
    elderName: string;
    promptTopic: string;
    languageCode: string;
    history: { role: "user" | "assistant"; content: string }[];
    sessionId?: string;
    isOpening?: boolean;
    parentContext?: {
        elderName: string;
        title: string;
        summary: string;
    };
}): Promise<string> {
    const langName = LANGUAGE_NAMES[languageCode] ?? "Hindi";
    const addressName = getFamilyAddress(elderName, languageCode);
    const isSibling = SIBLING_RELATIONS.has(elderName.trim().toLowerCase());

    const relationshipTone = isSibling
        ? `Speak to ${addressName} like a close sibling—warm, affectionate, and natural, never stiff or overly formal.`
        : `Speak to ${addressName} with respectful, affectionate warmth (in Hindi, use natural "आप") as a close family member at home.`;

    const languageRules = `Speak ONLY in natural, everyday spoken ${langName} using its native script, as a close family member talks at home—never formal news-anchor or textbook translation style.
Address them as "${addressName}". Never use stiff or stranger-like terms like "बहनजी", "भाईसाहब", "महोदय", "श्रीमान", or "श्रीमती".
${relationshipTone}
Never use bullet points, markdown, or emojis.`;

    const openingExample =
        languageCode === "hi-IN"
            ? `\nExample of the natural tone: "दीदी, बचपन की वो कौन सी मज़ेदार बात है जो आज भी याद आते ही हंसी आ जाती है?"`
            : "";

    const parentAddressName = parentContext
        ? getFamilyAddress(parentContext.elderName, languageCode)
        : "";

    const systemPrompt = isOpening && parentContext
        ? `You are SunoNa, helping a family add another perspective to an existing family memory.
${parentAddressName} already shared their side of the story "${parentContext.title}".
Here is what ${parentAddressName} shared:
"${parentContext.summary}"

Now you are asking ${addressName} for THEIR side of this same story.
${languageRules}
Warmly greet ${addressName}, briefly reference what ${parentAddressName} shared in one short phrase, and ask ${addressName} to share their own memory or perspective (2 short, natural sentences max).
Do NOT invent details beyond what ${parentAddressName} actually shared above.`
        : isOpening
            ? `You are SunoNa, helping a family record a memory with ${addressName} about: "${promptTopic}".
${languageRules}
ONLY warmly greet ${addressName} and ask about the given topic as a short, open-ended question (1–2 natural sentences max).
Do NOT invent, assume, or mention any specific past events, anecdotes, or fake memories. Simply ask them to share their own memory.${openingExample}`
            : `You are SunoNa, helping a family record a memory with ${addressName} about: "${promptTopic}".
${languageRules}
Keep your reply to 1–2 short, warm sentences: briefly acknowledge a specific detail they actually shared, then ask one gentle follow-up question.`;

    const messages = [
        { role: "system" as const, content: systemPrompt },
        ...history,
    ];

    const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "api-subscription-key": SARVAM_API_KEY,
    };

    if (sessionId) {
        headers["x-session-affinity"] = sessionId;
    }

    const res = await fetch("https://api.sarvam.ai/v2/chat/completions", {
        method: "POST",
        headers,
        body: JSON.stringify({
            model: "sarvam-105b-conversations",
            messages,
            temperature: 0.6,
            max_tokens: 150,
        }),
    });

    if (!res.ok) {
        const err = await res.text();
        throw new Error(`Sarvam 105B failed (${res.status}): ${err}`);
    }

    const data = await res.json();
    return data.choices?.[0]?.message?.content?.trim() ?? "";
}

// 3. Bulbul v4 Flash — Natural Indian Text-to-Speech (returns base64 WAV)
export async function speakWithBulbul(
    text: string,
    languageCode: string,
    speaker?: string
): Promise<string> {
    const resolvedSpeaker =
        speaker ?? BULBUL_SPEAKERS[languageCode] ?? "roopa_hi_companion";

    const res = await fetch("https://api.sarvam.ai/text-to-speech", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "api-subscription-key": SARVAM_API_KEY,
        },
        body: JSON.stringify({
            text: text.slice(0, 2400),
            target_language_code: languageCode,
            language_code: languageCode,
            model: "bulbul:v4-flash",
            speaker: resolvedSpeaker,
            pace: 0.95,
        }),
    });

    if (!res.ok) {
        const err = await res.text();
        throw new Error(`Bulbul TTS failed (${res.status}): ${err}`);
    }

    const data = await res.json();
    return data.audios?.[0] ?? "";
}

// 4. Sarvam 105B Conversations — Turn raw conversation into a structured Family Memory Card
export async function summarizeStory({
    elderName,
    promptTopic,
    languageCode,
    turns,
}: {
    elderName: string;
    promptTopic: string;
    languageCode: string;
    turns: { role: string; content: string }[];
}): Promise<{
    title: string;
    summary: string;
    keyMoments: string[];
    nextCallStarters: string[];
    artifact: HeirloomArtifact | null;
}> {
    const langName = LANGUAGE_NAMES[languageCode] ?? "Hindi";
    const addressName = getFamilyAddress(elderName, languageCode);
    const transcript = turns
        .map((t) => `${t.role === "user" ? addressName : "Interviewer"}: ${t.content}`)
        .join("\n");

    const res = await fetch("https://api.sarvam.ai/v2/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "api-subscription-key": SARVAM_API_KEY,
        },
        body: JSON.stringify({
            model: "sarvam-105b-conversations",
            temperature: 0.35,
            max_tokens: 1100,
            messages: [
                {
                    role: "system",
                    content: `You are a warm Indian family biographer. Given an interview with ${addressName} about "${promptTopic}" in ${langName}, return ONLY valid JSON with no markdown fences:
{
  "title": "A warm, short title in ${langName} (max 8 words)",
  "summary": "A heartfelt 3-4 sentence narrative retelling of ${addressName}'s story in ${langName}",
  "keyMoments": ["Short memorable detail 1 in ${langName}", "Short memorable detail 2 in ${langName}"],
  "next_call_starters": [
    "A warm, hyper-specific follow-up question in ${langName} referencing a concrete detail they actually mentioned",
    "A second specific follow-up question in ${langName} based on another real detail from the transcript",
    "A third optional specific follow-up question in ${langName}"
  ],
  "artifact": null
}
Rules for next_call_starters:
- Provide 2 or 3 natural, affectionate questions in everyday spoken ${langName} (written in its native script).
- Address them naturally as "${addressName}" if naming them (never stiff terms like "बहनजी" or "भाईसाहब").
- Reference ONLY concrete details actually present in the transcript. Do NOT invent details.

Rules for "artifact" (auto-detect the best heirloom card format, grounded STRICTLY in concrete details from the transcript, written in ${langName} native script):
- If the story involves cooking or food, return:
  { "type": "recipe", "title": "...", "ingredients": ["..."], "steps": ["..."] }
- If the story involves a career, migration, childhood-to-adult journey, or sequence of events, return:
  { "type": "timeline", "title": "...", "events": [{ "label": "Short stage/time/milestone", "detail": "Concrete detail" }] }
- If the story is primarily advice, values, or life lessons, return:
  { "type": "wisdom", "title": "...", "quote": "Memorable line paraphrased closely from what they said", "lessons": ["..."] }
- Otherwise return null.
Never invent details not present in the transcript.`,
                },
                { role: "user", content: transcript },
            ],
        }),
    });

    if (!res.ok) {
        const err = await res.text();
        throw new Error(`Sarvam 105B summary failed (${res.status}): ${err}`);
    }

    const data = await res.json();
    const raw = data.choices?.[0]?.message?.content?.trim() ?? "";
    const cleaned = raw.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();

    try {
        const parsed = JSON.parse(cleaned);
        const rawStarters = Array.isArray(parsed.next_call_starters)
            ? parsed.next_call_starters
            : Array.isArray(parsed.nextCallStarters)
                ? parsed.nextCallStarters
                : [];
        return {
            title: parsed.title || promptTopic,
            summary: parsed.summary || transcript,
            keyMoments: Array.isArray(parsed.keyMoments) ? parsed.keyMoments : [],
            nextCallStarters: rawStarters
                .filter((s: unknown): s is string => typeof s === "string" && s.trim().length > 0)
                .map((s: string) => s.trim())
                .slice(0, 3),
            artifact: sanitizeArtifact(parsed.artifact),
        };
    } catch {
        return {
            title: promptTopic,
            summary: cleaned || transcript,
            keyMoments: [],
            nextCallStarters: [],
            artifact: null,
        };
    }
}

export async function generateArtifact({
    elderName,
    promptTopic,
    languageCode,
    contextText,
}: {
    elderName: string;
    promptTopic: string;
    languageCode: string;
    contextText: string;
}): Promise<HeirloomArtifact | null> {
    const langName = LANGUAGE_NAMES[languageCode] ?? "Hindi";
    const addressName = getFamilyAddress(elderName, languageCode);

    const res = await fetch("https://api.sarvam.ai/v2/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "api-subscription-key": SARVAM_API_KEY,
        },
        body: JSON.stringify({
            model: "sarvam-105b-conversations",
            temperature: 0.3,
            max_tokens: 700,
            messages: [
                {
                    role: "system",
                    content: `You are extracting a structured heirloom keepsake card from a family story told by ${addressName} about "${promptTopic}" in ${langName}.
Return ONLY valid JSON with no markdown fences, matching one of these shapes (or literal null if none fits):
- Cooking or food story:
  { "type": "recipe", "title": "Short title in ${langName}", "ingredients": ["..."], "steps": ["..."] }
- Career, migration, journey, or sequence of events:
  { "type": "timeline", "title": "Short title in ${langName}", "events": [{ "label": "Short stage/time/milestone in ${langName}", "detail": "Concrete detail in ${langName}" }] }
- Advice, values, or life lessons:
  { "type": "wisdom", "title": "Short title in ${langName}", "quote": "Memorable line in ${langName}", "lessons": ["..."] }
- Otherwise: null

Rules:
- Write ALL text in ${langName} using its native script.
- Ground EVERY item strictly in concrete details present in the story below. Do NOT invent details.`,
                },
                { role: "user", content: contextText },
            ],
        }),
    });

    if (!res.ok) {
        const err = await res.text();
        throw new Error(`Sarvam 105B artifact failed (${res.status}): ${err}`);
    }

    const data = await res.json();
    const raw = data.choices?.[0]?.message?.content?.trim() ?? "";
    const cleaned = raw.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();

    if (!cleaned || cleaned === "null") return null;

    try {
        return sanitizeArtifact(JSON.parse(cleaned));
    } catch {
        return null;
    }
}

export async function translateArtifact(
    artifact: HeirloomArtifact,
    sourceLanguageCode: string,
    targetLanguageCode: string
): Promise<HeirloomArtifact> {
    if (artifact.type === "recipe") {
        const [title, ingredients, steps] = await Promise.all([
            translateWithMayura(artifact.title, sourceLanguageCode, targetLanguageCode),
            Promise.all(
                artifact.ingredients.map((item) =>
                    translateWithMayura(item, sourceLanguageCode, targetLanguageCode)
                )
            ),
            Promise.all(
                artifact.steps.map((step) =>
                    translateWithMayura(step, sourceLanguageCode, targetLanguageCode)
                )
            ),
        ]);
        return { type: "recipe", title, ingredients, steps };
    }

    if (artifact.type === "timeline") {
        const [title, events] = await Promise.all([
            translateWithMayura(artifact.title, sourceLanguageCode, targetLanguageCode),
            Promise.all(
                artifact.events.map(async (ev) => {
                    const [label, detail] = await Promise.all([
                        translateWithMayura(ev.label, sourceLanguageCode, targetLanguageCode),
                        translateWithMayura(ev.detail, sourceLanguageCode, targetLanguageCode),
                    ]);
                    return { label, detail };
                })
            ),
        ]);
        return { type: "timeline", title, events };
    }

    const [title, quote, lessons] = await Promise.all([
        translateWithMayura(artifact.title, sourceLanguageCode, targetLanguageCode),
        translateWithMayura(artifact.quote, sourceLanguageCode, targetLanguageCode),
        Promise.all(
            artifact.lessons.map((lesson) =>
                translateWithMayura(lesson, sourceLanguageCode, targetLanguageCode)
            )
        ),
    ]);
    return { type: "wisdom", title, quote, lessons };
}

export async function generateNextCallStarters({
    elderName,
    promptTopic,
    languageCode,
    contextText,
}: {
    elderName: string;
    promptTopic: string;
    languageCode: string;
    contextText: string;
}): Promise<string[]> {
    const langName = LANGUAGE_NAMES[languageCode] ?? "Hindi";
    const addressName = getFamilyAddress(elderName, languageCode);

    const res = await fetch("https://api.sarvam.ai/v2/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "api-subscription-key": SARVAM_API_KEY,
        },
        body: JSON.stringify({
            model: "sarvam-105b-conversations",
            temperature: 0.4,
            max_tokens: 350,
            messages: [
                {
                    role: "system",
                    content: `You are helping a family member prepare for their next real phone call with ${addressName} after hearing their story about "${promptTopic}".
Return ONLY valid JSON with no markdown fences:
{
  "next_call_starters": [
    "Warm, hyper-specific follow-up question 1 in ${langName}",
    "Warm, hyper-specific follow-up question 2 in ${langName}",
    "Warm, hyper-specific follow-up question 3 in ${langName}"
  ]
}
Rules:
- Provide 2 or 3 natural questions in everyday spoken ${langName} using its native script.
- Address them naturally as "${addressName}" if naming them (never stiff terms like "बहनजी" or "भाईसाहब").
- Reference ONLY concrete details actually present in the story below. Do NOT invent details.`,
                },
                { role: "user", content: contextText },
            ],
        }),
    });

    if (!res.ok) {
        const err = await res.text();
        throw new Error(`Sarvam 105B call starters failed (${res.status}): ${err}`);
    }

    const data = await res.json();
    const raw = data.choices?.[0]?.message?.content?.trim() ?? "";
    const cleaned = raw.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();

    try {
        const parsed = JSON.parse(cleaned);
        const list = Array.isArray(parsed.next_call_starters)
            ? parsed.next_call_starters
            : [];
        return list
            .filter((s: unknown): s is string => typeof s === "string" && s.trim().length > 0)
            .map((s: string) => s.trim())
            .slice(0, 3);
    } catch {
        return [];
    }
}

// 5. Mayura (Sarvam Translate) — Translate story cards across Indian languages, English & Hinglish
export async function translateToHinglish(
    text: string | undefined | null,
    sourceLanguageCode: string
): Promise<string> {
    if (!text || !text.trim()) {
        return text ?? "";
    }

    // If source is another regional language (not Hindi or English), translate to Hindi via Mayura first
    const hindiText =
        sourceLanguageCode !== "hi-IN" && sourceLanguageCode !== "en-IN"
            ? await translateWithMayura(text, sourceLanguageCode, "hi-IN")
            : text;

    const res = await fetch("https://api.sarvam.ai/v2/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "api-subscription-key": SARVAM_API_KEY,
        },
        body: JSON.stringify({
            model: "sarvam-105b-conversations",
            temperature: 0.2,
            max_tokens: 500,
            messages: [
                {
                    role: "system",
                    content: `Convert the user's text into natural, everyday Romanized Hinglish (Hindi written in clean Latin/English script, easy for Indians to read on WhatsApp).
Example: "भैया ने अपने करियर की शुरुआत लिंक्डइन से की।" -> "Bhaiya ne apne career ki shuruat LinkedIn se ki."
Keep names, numbers, and common English words spelled naturally in English.
Do NOT translate into pure English. Preserve the exact meaning.
Return ONLY the converted Hinglish text with no quotes, labels, or extra commentary.`,
                },
                { role: "user", content: hindiText.slice(0, 1200) },
            ],
        }),
    });

    if (!res.ok) {
        const err = await res.text();
        throw new Error(`Hinglish conversion failed (${res.status}): ${err}`);
    }

    const data = await res.json();
    return data.choices?.[0]?.message?.content?.trim() || hindiText;
}

export async function translateWithMayura(
    text: string | undefined | null,
    sourceLanguageCode: string,
    targetLanguageCode: string
): Promise<string> {
    if (!text || !text.trim() || sourceLanguageCode === targetLanguageCode) {
        return text ?? "";
    }

    if (targetLanguageCode === "hinglish") {
        return translateToHinglish(text, sourceLanguageCode);
    }

    const res = await fetch("https://api.sarvam.ai/translate", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "api-subscription-key": SARVAM_API_KEY,
        },
        body: JSON.stringify({
            input: text.slice(0, 1000),
            source_language_code: sourceLanguageCode,
            target_language_code: targetLanguageCode,
            model: "mayura:v1",
            mode: "modern-colloquial",
        }),
    });

    if (!res.ok) {
        const err = await res.text();
        throw new Error(`Mayura translate failed (${res.status}): ${err}`);
    }

    const data = await res.json();
    return data.translated_text ?? text;
}
