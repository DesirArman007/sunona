"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { buildFollowUpWhatsAppUrl } from "@/lib/whatsapp";
import { downloadMemoryPostcard } from "@/lib/generatePostcard";

type SummaryJson = {
    title: string;
    summary: string;
    keyMoments?: string[];
    englishTitle?: string;
    englishSummary?: string;
    followUpQuestion?: string;
    followUpPrompt?: string;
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
    sender_name?: string | null;
    icebreaker_audio_url?: string | null;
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

export default function VaultStoryCard({
    story,
    canDelete = true,
}: {
    story: VaultStory;
    canDelete?: boolean;
}) {
    const summary = story.summary_json;
    const originalTitle = summary?.title || story.prompt_topic;
    const originalSummary = summary?.summary || "";
    const originalKeyMoments = summary?.keyMoments ?? [];

    const [selectedLang, setSelectedLang] = useState<string>(story.language_code);
    const [displayTitle, setDisplayTitle] = useState<string>(originalTitle);
    const [displaySummary, setDisplaySummary] = useState<string>(originalSummary);
    const [displayKeyMoments, setDisplayKeyMoments] = useState<string[]>(originalKeyMoments);
    const [isTranslating, setIsTranslating] = useState(false);
    const [translationError, setTranslationError] = useState<string | null>(null);
    const [audioError, setAudioError] = useState<string | null>(null);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [isPlayingOriginal, setIsPlayingOriginal] = useState(false);
    const [originalClipIndex, setOriginalClipIndex] = useState(0);
    const [showTranscript, setShowTranscript] = useState(false);
    const [copiedLink, setCopiedLink] = useState(false);
    const [isGeneratingPostcard, setIsGeneratingPostcard] = useState(false);
    const [origin, setOrigin] = useState("");
    const translationRequestRef = useRef(0);

    useEffect(() => {
        setOrigin(window.location.origin);
    }, []);

    const sortedTurns = [...(story.story_turns ?? [])].sort(
        (a, b) => a.turn_index - b.turn_index
    );

    const elderAudioUrls = sortedTurns
        .filter((t) => t.role === "user" && t.audio_url)
        .map((t) => t.audio_url as string);

    const shareUrl = origin ? `${origin}/vault/${story.slug}` : undefined;

    const followUpUrl = buildFollowUpWhatsAppUrl({
        elderName: story.elder_name,
        storyTitle: displayTitle || story.prompt_topic,
        shareUrl,
    });

    const hasDistinctEnglishCache =
        story.language_code !== "en-IN" &&
        Boolean(summary?.englishSummary) &&
        summary?.englishSummary?.trim() !== originalSummary.trim();

    const translationCacheRef = useRef(
        new Map<
            string,
            { title: string; summary: string; keyMoments: string[]; hasTranslatedMoments: boolean }
        >([
            [
                story.language_code,
                {
                    title: originalTitle,
                    summary: originalSummary,
                    keyMoments: originalKeyMoments,
                    hasTranslatedMoments: true,
                },
            ],
            ...(hasDistinctEnglishCache
                ? [
                    [
                        "en-IN",
                        {
                            title: summary?.englishTitle || originalTitle,
                            summary: summary?.englishSummary || "",
                            keyMoments: originalKeyMoments,
                            hasTranslatedMoments: originalKeyMoments.length === 0,
                        },
                    ] as const,
                ]
                : []),
        ])
    );

    const router = useRouter();
    const [isDeleting, setIsDeleting] = useState(false);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    useEffect(() => {
        return () => {
            audioRef.current?.pause();
        };
    }, []);

    function stopAllAudio() {
        if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.onended = null;
            audioRef.current.onerror = null;
            audioRef.current = null;
        }
        setIsSpeaking(false);
        setIsPlayingOriginal(false);
    }

    function playOriginalClipAt(index: number) {
        if (index >= elderAudioUrls.length) {
            setIsPlayingOriginal(false);
            setOriginalClipIndex(0);
            return;
        }

        const audio = new Audio(elderAudioUrls[index]);
        audioRef.current = audio;
        setOriginalClipIndex(index);
        setIsPlayingOriginal(true);

        audio.onended = () => playOriginalClipAt(index + 1);
        audio.onerror = () => playOriginalClipAt(index + 1);
        audio.play().catch(() => {
            setIsPlayingOriginal(false);
        });
    }

    function handlePlayOriginalVoice() {
        if (elderAudioUrls.length === 0) return;

        if (isPlayingOriginal) {
            stopAllAudio();
            return;
        }

        stopAllAudio();
        playOriginalClipAt(0);
    }

    async function handleShareStory() {
        const shareUrl = `${window.location.origin}/vault/${story.slug}`;
        if (navigator.share) {
            try {
                await navigator.share({
                    title: `${story.elder_name}'s Story — ${displayTitle}`,
                    text: `Listen to ${story.elder_name}'s memory on SunoNa`,
                    url: shareUrl,
                });
                return;
            } catch {
                // Fall back to clipboard if user cancels native share
            }
        }
        await navigator.clipboard.writeText(shareUrl);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
    }

    async function handleDownloadPostcard() {
        if (isGeneratingPostcard) return;
        setIsGeneratingPostcard(true);
        try {
            const url = `${window.location.origin}/vault/${story.slug}`;
            await downloadMemoryPostcard({
                slug: story.slug,
                elderName: story.elder_name,
                title: displayTitle || story.prompt_topic,
                summary: displaySummary || summary?.summary || "",
                createdAt: story.created_at,
                shareUrl: url,
            });
        } catch (err) {
            console.error("Postcard generation failed:", err);
        } finally {
            setIsGeneratingPostcard(false);
        }
    }

    async function handleDelete() {
        if (!confirm(`Delete this memory from ${story.elder_name}?`)) return;
        stopAllAudio();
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
        const requestId = ++translationRequestRef.current;
        setTranslationError(null);
        setAudioError(null);

        // Stop any summary audio currently speaking in the previous language
        if (isSpeaking) {
            stopAllAudio();
        }

        setSelectedLang(targetLang);

        const cached = translationCacheRef.current.get(targetLang);
        if (cached) {
            setDisplayTitle(cached.title);
            setDisplaySummary(cached.summary);
            setDisplayKeyMoments(cached.keyMoments);

            // If title & summary were pre-seeded without translated keyMoments, fetch only keyMoments
            if (cached.hasTranslatedMoments || originalKeyMoments.length === 0) {
                setIsTranslating(false);
                return;
            }

            try {
                const res = await fetch("/api/translate", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        keyMoments: originalKeyMoments,
                        sourceLanguageCode: story.language_code,
                        targetLanguageCode: targetLang,
                    }),
                });
                const data = await res.json();
                if (requestId !== translationRequestRef.current) return;
                if (!res.ok) {
                    throw new Error(data?.error || "Could not translate key moments");
                }
                const translatedMoments = Array.isArray(data.keyMoments)
                    ? data.keyMoments
                    : originalKeyMoments;
                translationCacheRef.current.set(targetLang, {
                    ...cached,
                    keyMoments: translatedMoments,
                    hasTranslatedMoments: true,
                });
                setDisplayKeyMoments(translatedMoments);
            } catch (err) {
                if (requestId !== translationRequestRef.current) return;
                console.error("Key moments translation failed:", err);
                setTranslationError("Could not translate key moments right now.");
            }
            return;
        }

        if (!originalSummary && !originalTitle) return;
        setIsTranslating(true);

        try {
            const res = await fetch("/api/translate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    title: originalTitle,
                    summary: originalSummary,
                    keyMoments: originalKeyMoments,
                    sourceLanguageCode: story.language_code,
                    targetLanguageCode: targetLang,
                }),
            });

            const data = await res.json();
            if (requestId !== translationRequestRef.current) return;

            if (!res.ok) {
                throw new Error(data?.error || "Translation failed");
            }

            const newTitle = data.title || originalTitle;
            const newSummary = data.summary || "";
            const newKeyMoments = Array.isArray(data.keyMoments)
                ? data.keyMoments
                : originalKeyMoments;

            if (!newSummary && originalSummary) {
                throw new Error("Empty translation returned");
            }

            translationCacheRef.current.set(targetLang, {
                title: newTitle,
                summary: newSummary,
                keyMoments: newKeyMoments,
                hasTranslatedMoments: true,
            });
            setDisplayTitle(newTitle);
            setDisplaySummary(newSummary);
            setDisplayKeyMoments(newKeyMoments);
        } catch (err: any) {
            if (requestId !== translationRequestRef.current) return;
            console.error("Translation failed:", err);
            const targetLabel =
                LANGUAGES.find((l) => l.code === targetLang)?.label ?? targetLang;
            setTranslationError(
                `Couldn't translate to ${targetLabel}. Showing original language.`
            );
            // Revert displayed text + dropdown cleanly to original so Read Summary matches text
            setSelectedLang(story.language_code);
            setDisplayTitle(originalTitle);
            setDisplaySummary(originalSummary);
            setDisplayKeyMoments(originalKeyMoments);
        } finally {
            if (requestId === translationRequestRef.current) {
                setIsTranslating(false);
            }
        }
    }

    async function handleReadSummary() {
        if (isSpeaking) {
            stopAllAudio();
            return;
        }

        if (isTranslating || !displaySummary.trim()) return;

        stopAllAudio();
        setAudioError(null);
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
            if (!res.ok || !data.audioBase64) {
                throw new Error(data?.error || "TTS failed");
            }

            const audio = new Audio(`data:audio/wav;base64,${data.audioBase64}`);
            audioRef.current = audio;
            audio.onended = () => setIsSpeaking(false);
            audio.onerror = () => {
                setAudioError("Could not play summary audio. Please try again.");
                setIsSpeaking(false);
            };
            await audio.play();
        } catch (err) {
            console.error("Read summary failed:", err);
            setAudioError("Could not generate summary audio. Please try again.");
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
                {elderAudioUrls.length > 0 && (
                    <button
                        type="button"
                        onClick={handlePlayOriginalVoice}
                        className={`btn ${isPlayingOriginal ? "bg-ink text-white" : "btn-primary"}`}
                    >
                        {isPlayingOriginal
                            ? `⏹ Stop (${originalClipIndex + 1}/${elderAudioUrls.length})`
                            : `▶ Play ${story.elder_name}'s Voice`}
                    </button>
                )}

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
                    onClick={handleReadSummary}
                    disabled={isTranslating || !displaySummary.trim()}
                    className={`btn ${isSpeaking
                            ? "bg-ink text-white"
                            : elderAudioUrls.length > 0
                                ? "btn-secondary"
                                : "btn-primary"
                        }`}
                >
                    {isSpeaking ? "⏹ Stop" : "🔊 Read Summary"}
                </button>

                <button
                    type="button"
                    onClick={handleShareStory}
                    className="btn btn-secondary text-sm"
                >
                    {copiedLink ? "✓ Link Copied" : "Share Memory"}
                </button>

                {canDelete && (
                    <button
                        type="button"
                        onClick={handleDelete}
                        disabled={isDeleting}
                        className="ml-auto min-h-11 px-2 text-sm text-umber hover:text-red-700 disabled:opacity-50"
                    >
                        {isDeleting ? "Deleting..." : "Delete"}
                    </button>
                )}
            </div>

            {(translationError || audioError) && (
                <p
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
                >
                    {translationError || audioError}
                </p>
            )}

            <p lang={selectedLang} className="break-words font-serif text-[18px] leading-[1.8]">
                {isTranslating ? "Translating memory..." : displaySummary}
            </p>

            {displayKeyMoments.length > 0 && (
                <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-umber">Key Moments</h3>
                    <ul className="flex flex-wrap gap-2">
                        {displayKeyMoments.map((moment, idx) => (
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
                            : `View Full Transcript & Clips (${sortedTurns.length}) ↓`}
                    </button>
                )}

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={handleDownloadPostcard}
                        disabled={isGeneratingPostcard}
                        aria-busy={isGeneratingPostcard}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-linen bg-ivory px-4 py-2 text-xs font-semibold text-ink shadow-sm transition hover:border-terracotta hover:bg-parchment disabled:cursor-wait disabled:opacity-70"
                    >
                        Download Postcard
                    </button>

                    <a
                        href={followUpUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-800"
                    >
                        Call / Follow up with {story.elder_name} →
                    </a>
                </div>
            </div>

            {showTranscript && sortedTurns.length > 0 && (
                <div className="space-y-3 rounded-2xl border border-linen bg-parchment p-4">
                    {story.icebreaker_audio_url && (
                        <div className="rounded-xl border border-terracotta/40 bg-ivory p-3.5">
                            <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-umber">
                                {story.sender_name?.trim() || "Family"} (Voice Greeting)
                            </p>
                            <audio
                                controls
                                preload="none"
                                src={story.icebreaker_audio_url}
                                className="mt-1.5 h-9 w-full"
                            />
                        </div>
                    )}

                    {sortedTurns.map((turn) => {
                        const isElder = turn.role === "user";
                        return (
                            <div
                                key={turn.id}
                                className={`rounded-xl p-3.5 ${isElder ? "border border-linen bg-ivory" : "bg-transparent pl-2"
                                    }`}
                            >
                                <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-umber">
                                    {isElder ? `${story.elder_name} (Original Voice)` : "SunoNa"}
                                </p>
                                <p className="text-sm leading-relaxed">{turn.content}</p>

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
