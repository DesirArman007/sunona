"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { buildFollowUpWhatsAppUrl } from "@/lib/whatsapp";

type SummaryJson = {
    title: string;
    summary: string;
    keyMoments?: string[];
    englishTitle?: string;
    englishSummary?: string;
};

type StoryTurn = {
    id: string;
    role: string;
    content: string;
    turn_index: number;
    audio_url?: string | null;
};

type VaultStory = {
    id: string;
    slug: string;
    elder_name: string;
    prompt_topic: string;
    language_code: string;
    created_at: string;
    summary_json: SummaryJson | null;
    story_turns?: StoryTurn[];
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
    const [showTranscript, setShowTranscript] = useState(false);

    const sortedTurns = [...(story.story_turns ?? [])].sort(
        (a, b) => a.turn_index - b.turn_index
    );

    const followUpUrl = buildFollowUpWhatsAppUrl({
        elderName: story.elder_name,
        storyTitle: displayTitle || story.prompt_topic,
    });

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
    const audioRef = useRef<HTMLAudioElement | null>(null);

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
        <article className="card space-y-5 p-5 sm:p-10">
            <header className="space-y-2">
                <p className="text-xs font-semibold uppercase text-umber">
                    {story.elder_name} · {formattedDate}
                </p>
                <h2 className="break-words font-serif text-3xl font-medium leading-snug">
                    {isTranslating ? "Translating..." : displayTitle}
                </h2>
            </header>

            <div className="flex flex-wrap items-center gap-2 border-y border-linen py-3">
                <select
                    value={selectedLang}
                    onChange={(e) => handleLanguageChange(e.target.value)}
                    disabled={isTranslating}
                    aria-label="Translate story language"
                    className="min-h-11 max-w-full rounded-full border border-linen bg-ivory px-3 text-sm font-medium"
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
                    className={`btn min-w-28 ${isSpeaking ? "bg-ink text-white" : "btn-primary"}`}
                >
                    {isSpeaking ? "⏹ Stop" : "🔊 Listen"}
                </button>
                <button
                    type="button"
                    onClick={handleDelete}
                    disabled={isDeleting}
                    className="ml-auto min-h-11 px-2 text-sm text-umber hover:text-red-700 disabled:opacity-50"
                >
                    {isDeleting ? "Deleting..." : "Delete"}
                </button>
            </div>

            <p lang={selectedLang} className="break-words font-serif text-[18px] leading-[1.8]">
                {isTranslating ? "Translating memory with Mayura..." : displaySummary}
            </p>

            {summary?.keyMoments && summary.keyMoments.length > 0 && (
                <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-umber">Key Moments</h3>
                    <ul className="flex flex-wrap gap-2">
                        {summary.keyMoments.map((moment, idx) => (
                            <li key={idx} className="rounded-2xl border border-linen bg-parchment px-3 py-1.5 text-sm">
                                {moment}
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-linen pt-4">
                {sortedTurns.length > 0 && (
                    <button
                        type="button"
                        onClick={() => setShowTranscript((prev) => !prev)}
                        className="text-sm font-semibold text-amber-800 hover:text-amber-950 transition"
                    >
                        {showTranscript
                            ? "Hide Full Conversation ↑"
                            : `Hear ${story.elder_name}'s Voice & Transcript (${sortedTurns.length}) ↓`}
                    </button>
                )}

                <a
                    href={followUpUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-800"
                >
                    Call / Follow up with {story.elder_name} →
                </a>
            </div>

            {showTranscript && sortedTurns.length > 0 && (
                <div className="space-y-3 rounded-2xl border border-linen bg-parchment p-4">
                    {sortedTurns.map((turn) => {
                        const isElder = turn.role === "user";
                        return (
                            <div
                                key={turn.id}
                                className={`rounded-xl p-3.5 ${isElder
                                        ? "border border-linen bg-ivory"
                                        : "bg-transparent pl-2"
                                    }`}
                            >
                                <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-umber">
                                    {isElder ? `${story.elder_name} (Original Voice)` : "SunoNa"}
                                </p>
                                <p className="text-sm leading-relaxed">
                                    {turn.content}
                                </p>

                                {isElder && turn.audio_url && (
                                    <audio
                                        controls
                                        preload="none"
                                        src={turn.audio_url}
                                        className="mt-2.5 h-9 w-full"
                                    />
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </article>
    );
}
