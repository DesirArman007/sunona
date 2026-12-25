const SARVAM_API_KEY = process.env.SARVAM_API_KEY!;

if (!SARVAM_API_KEY) {
    throw new Error("Missing SARVAM_API_KEY environment variable");
}

// 1. Saaras v4 — Speech to Text
export async function transcribeWithSaaras(
    audioFile: File,
    languageCode: string
): Promise<string> {
    const cleanMimeType = (audioFile.type || "audio/webm").split(";")[0];
    const cleanFile = new File([await audioFile.arrayBuffer()], audioFile.name || "recording.webm", {
        type: cleanMimeType,
    });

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


// 2. Sarvam 105B Conversations — Warm Voice Interviewer
export async function generateInterviewerReply(params: {
    elderName: string;
    promptTopic: string;
    languageCode: string;
    history: { role: "user" | "assistant"; content: string }[];
}): Promise<string> {
    const systemPrompt = `You are KathaVault, a warm, respectful, and curious family story interviewer speaking with ${params.elderName}.
The family wants to hear their story about: "${params.promptTopic}".
Rules:
- Respond ONLY in the language matching code "${params.languageCode}" (natural spoken style, never stiff or robotic).
- Keep every response short (2 to 3 sentences max) so it sounds natural when spoken aloud.
- Acknowledge one specific detail they just shared, then ask ONE gentle follow-up question to draw out a vivid memory.
- Do not use markdown, bullet points, or emojis.`;

    const res = await fetch("https://api.sarvam.ai/v2/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "api-subscription-key": SARVAM_API_KEY,
        },
        body: JSON.stringify({
            model: "sarvam-105b-conversations",
            temperature: 0.6,
            max_tokens: 200,
            messages: [{ role: "system", content: systemPrompt }, ...params.history],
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
const BULBUL_SPEAKERS: Record<string, string> = {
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

