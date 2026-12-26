"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
type SummaryJson = {
    title: string;
    summary: string;
    keyMoments?: string[];
    englishTitle?: string;
    englishSummary?: string;
};

type VaultStory = {
    id: string;
    slug: string;
    elder_name: string;
    prompt_topic: string;
    language_code: string;
    created_at: string;
    summary_json: SummaryJson | null;
};

const LANGUAGES = [
    { code: "en-IN", label: "English" },
    { code: "hi-IN", label: "Hindi (हिन्दी)" },
    { code: "bn-IN", label: "Bengali (বাংলা)" },
    { code: "ta-IN", label: "Tamil (தமிழ்)" },
    { code: "te-IN", label: "Telugu (తెలుగు)" },
    { code: "mr-IN", label: "Marathi (मराठी)" },
    { code: "gu-IN", label: "Gujarati (ગુજરાતી)" },
    { code: "kn-IN", label: "Kannada (ಕನ್ನಡ)" },
    { code: "ml-IN", label: "Malayalam (മലയാളം)" },
    { code: "pa-IN", label: "Punjabi (ਪੰਜਾਬੀ)" },
    { code: "od-IN", label: "Odia (ଓଡ଼ିଆ)" },
];



export default function VaultStoryCard({ story }: { story: VaultStory }) {
    const summary = story.summary_json;
    const [selectedLang, setSelectedLang] = useState<string>(story.language_code);
    const [displayTitle, setDisplayTitle] = useState<string>(
        summary?.title || story.prompt_topic
    );
    const [displaySummary, setDisplaySummary] = useState<string>(
        summary?.summary || ""
    );
    const [isTranslating, setIsTranslating] = useState(false);
    const [isSpeaking, setIsSpeaking] = useState(false);

    const translationCacheRef = useRef(
        new Map<string, { title: string; summary: string }>([
            [
                story.language_code,
                {
                    title: summary?.title || story.prompt_topic,
                    summary: summary?.summary || "",
                },
            ],
            ...(summary?.englishSummary
                ? [
                    [
                        "en-IN",
                        {
                            title: summary.englishTitle || story.prompt_topic,
                            summary: summary.englishSummary,
                        },
                    ] as const,
                ]
                : []),
        ])
    );

    const router = useRouter();
    const [isDeleting, setIsDeleting] = useState(false);

    async function handleDelete() {
        if (!confirm(`Delete this memory from ${story.elder_name}?`)) return;
        setIsDeleting(true);
        try {
            const res = await fetch(`/api/stories/${story.slug}`, {
                method: "DELETE",
            });
            if (res.ok) router.refresh();
        } finally {
            setIsDeleting(false);
        }
    }


    const audioRef = useRef<HTMLAudioElement | null>(null);

    async function handleLanguageChange(targetLang: string) {
        setSelectedLang(targetLang);

        const cached = translationCacheRef.current.get(targetLang);
        if (cached) {
            setDisplayTitle(cached.title);
            setDisplaySummary(cached.summary);
            return;
        }

        if (!summary?.summary) return;
        setIsTranslating(true);

        try {
            const [titleRes, summaryRes] = await Promise.all([
                fetch("/api/translate", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        text: summary.title || story.prompt_topic,
                        sourceLanguageCode: story.language_code,
                        targetLanguageCode: targetLang,
                    }),
                }),
                fetch("/api/translate", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        text: summary.summary,
                        sourceLanguageCode: story.language_code,
                        targetLanguageCode: targetLang,
                    }),
                }),
            ]);

            const [titleData, summaryData] = await Promise.all([
                titleRes.json(),
                summaryRes.json(),
            ]);

            const newTitle = titleData.translatedText || summary.title;
            const newSummary = summaryData.translatedText || summary.summary;

            translationCacheRef.current.set(targetLang, {
                title: newTitle,
                summary: newSummary,
            });
            setDisplayTitle(newTitle);
            setDisplaySummary(newSummary);
        } catch (err) {
            console.error("Translation failed:", err);
        } finally {
            setIsTranslating(false);
        }
    }

    async function handleListen() {
        if (isSpeaking && audioRef.current) {
            audioRef.current.pause();
            setIsSpeaking(false);
            return;
        }

        setIsSpeaking(true);
        try {
            // Speak in the currently viewed language (fallback to native if English)
            const speakLang =
                selectedLang === "en-IN" ? story.language_code : selectedLang;
            const speakText =
                selectedLang === "en-IN"
                    ? summary?.summary || displaySummary
                    : displaySummary;

            const res = await fetch("/api/speak", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    text: displaySummary,
                    languageCode: selectedLang,
                }),
            });


            const data = await res.json();
            if (!res.ok || !data.audioBase64) throw new Error("TTS failed");

            const audio = new Audio(`data:audio/wav;base64,${data.audioBase64}`);
            audioRef.current = audio;
            audio.onended = () => setIsSpeaking(false);
            audio.onerror = () => setIsSpeaking(false);
            await audio.play();
        } catch {
            setIsSpeaking(false);
        }
    }

    const formattedDate = new Date(story.created_at).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });

    return (
        <article className="bg-white rounded-3xl shadow-sm border border-amber-200/80 p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-amber-700">
                        {story.elder_name} · {formattedDate}
                    </p>
                    <h2 className="text-xl sm:text-2xl font-bold text-stone-900 mt-1">
                        {isTranslating ? "Translating..." : displayTitle}
                    </h2>
                </div>

                <div className="flex items-center gap-2">
                    <select
                        value={selectedLang}
                        onChange={(e) => handleLanguageChange(e.target.value)}
                        disabled={isTranslating}
                        aria-label="Translate story language"
                        className="text-sm font-medium bg-amber-50 border border-amber-300 rounded-full px-3 py-1.5 text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    >
                        {LANGUAGES.map((lang) => (
                            <option key={lang.code} value={lang.code}>
                                {lang.label}
                                {lang.code === story.language_code ? " (Original)" : ""}
                            </option>
                        ))}
                    </select>

                    <button
                        type="button"
                        onClick={handleListen}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold transition"
                    >
                        <span>{isSpeaking ? "⏹ Stop" : "🔊 Listen"}</span>
                    </button>
                </div>
            </div>

            <p className="text-base sm:text-lg leading-relaxed text-stone-700">
                {isTranslating ? "Translating memory with Mayura..." : displaySummary}
            </p>

            {summary?.keyMoments && summary.keyMoments.length > 0 && (
                <div className="pt-2 border-t border-amber-100">
                    <p className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-2">
                        Key Moments
                    </p>
                    <div className="flex flex-wrap gap-2">
                        {summary.keyMoments.map((moment, idx) => (
                            <span
                                key={idx}
                                className="text-sm bg-amber-50 text-amber-900 border border-amber-200/80 rounded-full px-3.5 py-1"
                            >
                                ✨ {moment}
                            </span>
                        ))}
                    </div>
                </div>
            )}
        </article>
    );
}
