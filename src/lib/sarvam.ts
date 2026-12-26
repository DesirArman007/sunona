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
}: {
    elderName: string;
    promptTopic: string;
    languageCode: string;
    history: { role: "user" | "assistant"; content: string }[];
    sessionId?: string;
    isOpening?: boolean;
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

    const systemPrompt = isOpening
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
}): Promise<{ title: string; summary: string; keyMoments: string[] }> {
    const langName = LANGUAGE_NAMES[languageCode] ?? "Hindi";
    const transcript = turns
        .map((t) => `${t.role === "user" ? elderName : "Interviewer"}: ${t.content}`)
        .join("\n");

    const res = await fetch("https://api.sarvam.ai/v2/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "api-subscription-key": SARVAM_API_KEY,
        },
        body: JSON.stringify({
            model: "sarvam-105b-conversations",
            temperature: 0.4,
            max_tokens: 600,
            messages: [
                {
                    role: "system",
                    content: `You are a family biographer. Given an interview with ${elderName} about "${promptTopic}" in ${langName}, return ONLY valid JSON with no markdown fences:
{
  "title": "A warm, short title in ${langName} (max 8 words)",
  "summary": "A heartfelt 3-4 sentence narrative retelling of ${elderName}'s story in ${langName}",
  "keyMoments": ["Short memorable detail 1 in ${langName}", "Short memorable detail 2 in ${langName}"]
}`,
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
        return {
            title: parsed.title || promptTopic,
            summary: parsed.summary || transcript,
            keyMoments: Array.isArray(parsed.keyMoments) ? parsed.keyMoments : [],
        };
    } catch {
        return {
            title: promptTopic,
            summary: cleaned || transcript,
            keyMoments: [],
        };
    }
}

// 5. Mayura (Sarvam Translate) — Translate story cards across Indian languages & English
export async function translateWithMayura(
    text: string | undefined | null,
    sourceLanguageCode: string,
    targetLanguageCode: string
): Promise<string> {
    if (!text || !text.trim() || sourceLanguageCode === targetLanguageCode) {
        return text ?? "";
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
