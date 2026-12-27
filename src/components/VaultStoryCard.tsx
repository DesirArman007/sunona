"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { buildFollowUpWhatsAppUrl, buildStarterWhatsAppUrl } from "@/lib/whatsapp";
import { downloadMemoryPostcard } from "@/lib/generatePostcard";
import { downloadCallInviteIcs } from "@/lib/generateCalendarInvite";
import CallCompanionModal, {
    type CallLogRecord,
} from "@/components/CallCompanionModal";
import HeirloomArtifactCard from "@/components/HeirloomArtifactCard";
import PassTheMicModal from "@/components/PassTheMicModal";
import { sanitizeArtifact, type HeirloomArtifact } from "@/lib/artifact";

type SummaryJson = {
    title: string;
    summary: string;
    keyMoments?: string[];
    englishTitle?: string;
    englishSummary?: string;
    nextCallStarters?: string[];
    englishNextCallStarters?: string[];
    artifact?: HeirloomArtifact | null;
    englishArtifact?: HeirloomArtifact | null;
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
    next_call_starters?: string[] | null;
    parent_story_id?: string | null;
    story_turns?: StoryTurn[];
};

const LANGUAGES = [
    { code: "en-IN", label: "English" },
    { code: "hinglish", label: "Hinglish (Roman Hindi)" },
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

function getPerspectiveDisplayName(rawName: string): string {
    const lower = rawName.trim().toLowerCase();
    if (lower === "brother") return "Bhaiya";
    if (lower === "sister") return "Didi";
    if (lower === "mom" || lower === "mother") return "Mummy";
    if (lower === "dad" || lower === "father") return "Papa";
    return rawName.trim() || "Family";
}

export default function VaultStoryCard({
    story,
    perspectives = [],
    canDelete = true,
    onCallLogged,
    onPerspectiveCreated,
}: {
    story: VaultStory;
    perspectives?: VaultStory[];
    canDelete?: boolean;
    onCallLogged?: (callLog: CallLogRecord) => void;
    onPerspectiveCreated?: (newStory: VaultStory) => void;
}) {
    const allPerspectives = [story, ...perspectives];
    const [activeStoryId, setActiveStoryId] = useState<string>(story.id);
    const [isPassMicOpen, setIsPassMicOpen] = useState(false);

    const activeStory =
        allPerspectives.find((p) => p.id === activeStoryId) ?? story;

    const perspectiveTabs =
        perspectives.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-linen pb-4">
                <div
                    className="flex flex-wrap items-center gap-1.5"
                    role="tablist"
                    aria-label="Story perspectives"
                >
                    {allPerspectives.map((p) => {
                        const isActive = p.id === activeStory.id;
                        const label = `${getPerspectiveDisplayName(p.elder_name)}'s Side`;
                        return (
                            <button
                                key={p.id}
                                type="button"
                                role="tab"
                                aria-selected={isActive}
                                onClick={() => setActiveStoryId(p.id)}
                                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                                    isActive
                                        ? "border-terracotta bg-terracotta text-white"
                                        : "border-linen bg-parchment text-umber hover:border-terracotta hover:text-ink"
                                }`}
                            >
                                {label}
                            </button>
                        );
                    })}
                </div>
                <span className="rounded-full border border-[#DFD3C3] bg-[#FDF9F2] px-2.5 py-0.5 text-[11px] font-bold text-[#9A4A17]">
                    {allPerspectives.length} Perspectives
                </span>
            </div>
        ) : null;

    const parentTitle = story.summary_json?.title || story.prompt_topic;

    return (
        <>
            <VaultStoryCardInner
                key={activeStory.id}
                story={activeStory}
                canDelete={canDelete}
                onCallLogged={onCallLogged}
                perspectiveTabs={perspectiveTabs}
                onOpenPassTheMic={
                    canDelete ? () => setIsPassMicOpen(true) : undefined
                }
            />
            {canDelete && (
                <PassTheMicModal
                    isOpen={isPassMicOpen}
                    onClose={() => setIsPassMicOpen(false)}
                    parentStoryId={story.id}
                    parentElderName={story.elder_name}
                    parentTitle={parentTitle}
                    defaultLanguageCode={story.language_code}
                    onCreated={onPerspectiveCreated}
                />
            )}
        </>
    );
}

function VaultStoryCardInner({
    story,
    canDelete = true,
    onCallLogged,
    perspectiveTabs,
    onOpenPassTheMic,
}: {
    story: VaultStory;
    canDelete?: boolean;
    onCallLogged?: (callLog: CallLogRecord) => void;
    perspectiveTabs?: React.ReactNode;
    onOpenPassTheMic?: () => void;
}) {
    const summary = story.summary_json;
    const originalTitle = summary?.title || story.prompt_topic;
    const originalSummary = summary?.summary || "";
    const originalKeyMoments = summary?.keyMoments ?? [];
    const initialCallStarters =
        Array.isArray(story.next_call_starters) && story.next_call_starters.length > 0
            ? story.next_call_starters
            : Array.isArray(summary?.nextCallStarters)
                ? summary.nextCallStarters
                : [];
    const initialArtifact = sanitizeArtifact(summary?.artifact);
    const preseededEnglishArtifact = sanitizeArtifact(summary?.englishArtifact);

    const [originalCallStarters, setOriginalCallStarters] =
        useState<string[]>(initialCallStarters);
    const [originalArtifact, setOriginalArtifact] =
        useState<HeirloomArtifact | null>(initialArtifact);
    const [selectedLang, setSelectedLang] = useState<string>(story.language_code);
    const [displayTitle, setDisplayTitle] = useState<string>(originalTitle);
    const [displaySummary, setDisplaySummary] = useState<string>(originalSummary);
    const [displayKeyMoments, setDisplayKeyMoments] = useState<string[]>(originalKeyMoments);
    const [displayCallStarters, setDisplayCallStarters] =
        useState<string[]>(initialCallStarters);
    const [displayArtifact, setDisplayArtifact] =
        useState<HeirloomArtifact | null>(initialArtifact);
    const [isExtractingArtifact, setIsExtractingArtifact] = useState(false);
    const [artifactNotice, setArtifactNotice] = useState<string | null>(null);
    const [copiedStarterIdx, setCopiedStarterIdx] = useState<number | null>(null);
    const [isGeneratingStarters, setIsGeneratingStarters] = useState(false);
    const [startersError, setStartersError] = useState<string | null>(null);
    const [isCallCompanionOpen, setIsCallCompanionOpen] = useState(false);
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

    const preseededEnglishStarters =
        Array.isArray(summary?.englishNextCallStarters) &&
        summary.englishNextCallStarters.length > 0
            ? summary.englishNextCallStarters
            : [];

    const translationCacheRef = useRef(
        new Map<
            string,
            {
                title: string;
                summary: string;
                keyMoments: string[];
                nextCallStarters: string[];
                artifact: HeirloomArtifact | null;
                hasTranslatedMoments: boolean;
                hasTranslatedStarters: boolean;
                hasTranslatedArtifact: boolean;
            }
        >([
            [
                story.language_code,
                {
                    title: originalTitle,
                    summary: originalSummary,
                    keyMoments: originalKeyMoments,
                    nextCallStarters: originalCallStarters,
                    artifact: originalArtifact,
                    hasTranslatedMoments: true,
                    hasTranslatedStarters: true,
                    hasTranslatedArtifact: true,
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
                            nextCallStarters: preseededEnglishStarters,
                            artifact: preseededEnglishArtifact,
                            hasTranslatedMoments: originalKeyMoments.length === 0,
                            hasTranslatedStarters:
                                originalCallStarters.length === 0 ||
                                preseededEnglishStarters.length > 0,
                            hasTranslatedArtifact:
                                !originalArtifact || Boolean(preseededEnglishArtifact),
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

    async function handleCopyStarter(starter: string, idx: number) {
        try {
            await navigator.clipboard.writeText(starter);
            setCopiedStarterIdx(idx);
            setTimeout(() => {
                setCopiedStarterIdx((current) => (current === idx ? null : current));
            }, 1800);
        } catch {
            // ignore clipboard failures
        }
    }

    function handleScheduleCall() {
        const url = `${window.location.origin}/vault/${story.slug}`;
        downloadCallInviteIcs({
            slug: story.slug,
            elderName: story.elder_name,
            storyTitle: displayTitle || story.prompt_topic,
            starters: displayCallStarters,
            shareUrl: url,
        });
    }

    async function handleGenerateCallStarters() {
        if (isGeneratingStarters) return;
        setIsGeneratingStarters(true);
        setStartersError(null);
        try {
            const res = await fetch(`/api/stories/${story.slug}/call-starters`, {
                method: "POST",
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data?.error || "Could not generate call starters");
            }

            const nativeStarters: string[] = Array.isArray(data.nextCallStarters)
                ? data.nextCallStarters
                : [];
            const englishStarters: string[] = Array.isArray(data.englishNextCallStarters)
                ? data.englishNextCallStarters
                : [];

            setOriginalCallStarters(nativeStarters);

            const nativeCache = translationCacheRef.current.get(story.language_code);
            if (nativeCache) {
                translationCacheRef.current.set(story.language_code, {
                    ...nativeCache,
                    nextCallStarters: nativeStarters,
                    hasTranslatedStarters: true,
                });
            }

            const enCache = translationCacheRef.current.get("en-IN");
            if (enCache && englishStarters.length > 0) {
                translationCacheRef.current.set("en-IN", {
                    ...enCache,
                    nextCallStarters: englishStarters,
                    hasTranslatedStarters: true,
                });
            }

            if (selectedLang === story.language_code) {
                setDisplayCallStarters(nativeStarters);
            } else if (selectedLang === "en-IN" && englishStarters.length > 0) {
                setDisplayCallStarters(englishStarters);
            } else if (nativeStarters.length > 0) {
                const translateRes = await fetch("/api/translate", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        nextCallStarters: nativeStarters,
                        sourceLanguageCode: story.language_code,
                        targetLanguageCode: selectedLang,
                    }),
                });
                const translateData = await translateRes.json();
                if (translateRes.ok && Array.isArray(translateData.nextCallStarters)) {
                    setDisplayCallStarters(translateData.nextCallStarters);
                    const curCache = translationCacheRef.current.get(selectedLang);
                    if (curCache) {
                        translationCacheRef.current.set(selectedLang, {
                            ...curCache,
                            nextCallStarters: translateData.nextCallStarters,
                            hasTranslatedStarters: true,
                        });
                    }
                } else {
                    setDisplayCallStarters(nativeStarters);
                }
            }
        } catch (err: any) {
            console.error("Generate call starters failed:", err);
            setStartersError(err?.message || "Could not generate call starters.");
        } finally {
            setIsGeneratingStarters(false);
        }
    }

    async function handleExtractArtifact() {
        if (isExtractingArtifact) return;
        setIsExtractingArtifact(true);
        setArtifactNotice(null);
        try {
            const res = await fetch(`/api/stories/${story.slug}/artifact`, {
                method: "POST",
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data?.error || "Could not extract heirloom card");
            }

            const nativeArtifact = sanitizeArtifact(data.artifact);
            const englishArtifact = sanitizeArtifact(data.englishArtifact);

            if (!nativeArtifact) {
                setArtifactNotice("No recipe, timeline, or wisdom pattern detected in this story.");
                return;
            }

            setOriginalArtifact(nativeArtifact);

            const nativeCache = translationCacheRef.current.get(story.language_code);
            if (nativeCache) {
                translationCacheRef.current.set(story.language_code, {
                    ...nativeCache,
                    artifact: nativeArtifact,
                    hasTranslatedArtifact: true,
                });
            }

            const enCache = translationCacheRef.current.get("en-IN");
            if (enCache && englishArtifact) {
                translationCacheRef.current.set("en-IN", {
                    ...enCache,
                    artifact: englishArtifact,
                    hasTranslatedArtifact: true,
                });
            }

            if (selectedLang === story.language_code) {
                setDisplayArtifact(nativeArtifact);
            } else if (selectedLang === "en-IN" && englishArtifact) {
                setDisplayArtifact(englishArtifact);
            } else {
                const translateRes = await fetch("/api/translate", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        artifact: nativeArtifact,
                        sourceLanguageCode: story.language_code,
                        targetLanguageCode: selectedLang,
                    }),
                });
                const translateData = await translateRes.json();
                const translated = sanitizeArtifact(translateData?.artifact);
                if (translateRes.ok && translated) {
                    setDisplayArtifact(translated);
                    const curCache = translationCacheRef.current.get(selectedLang);
                    if (curCache) {
                        translationCacheRef.current.set(selectedLang, {
                            ...curCache,
                            artifact: translated,
                            hasTranslatedArtifact: true,
                        });
                    }
                } else {
                    setDisplayArtifact(nativeArtifact);
                }
            }
        } catch (err: any) {
            console.error("Extract artifact failed:", err);
            setArtifactNotice(err?.message || "Could not extract heirloom card.");
        } finally {
            setIsExtractingArtifact(false);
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
            setDisplayCallStarters(cached.nextCallStarters);
            setDisplayArtifact(cached.artifact);

            const needsMoments =
                !cached.hasTranslatedMoments && originalKeyMoments.length > 0;
            const needsStarters =
                !cached.hasTranslatedStarters && originalCallStarters.length > 0;
            const needsArtifact =
                !cached.hasTranslatedArtifact && Boolean(originalArtifact);

            if (!needsMoments && !needsStarters && !needsArtifact) {
                setIsTranslating(false);
                return;
            }

            try {
                const res = await fetch("/api/translate", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        ...(needsMoments ? { keyMoments: originalKeyMoments } : {}),
                        ...(needsStarters ? { nextCallStarters: originalCallStarters } : {}),
                        ...(needsArtifact ? { artifact: originalArtifact } : {}),
                        sourceLanguageCode: story.language_code,
                        targetLanguageCode: targetLang,
                    }),
                });
                const data = await res.json();
                if (requestId !== translationRequestRef.current) return;
                if (!res.ok) {
                    throw new Error(data?.error || "Could not translate extra details");
                }
                const translatedMoments =
                    needsMoments && Array.isArray(data.keyMoments)
                        ? data.keyMoments
                        : cached.keyMoments;
                const translatedStarters =
                    needsStarters && Array.isArray(data.nextCallStarters)
                        ? data.nextCallStarters
                        : cached.nextCallStarters;
                const translatedArtifact = needsArtifact
                    ? sanitizeArtifact(data.artifact) ?? cached.artifact
                    : cached.artifact;
                translationCacheRef.current.set(targetLang, {
                    ...cached,
                    keyMoments: translatedMoments,
                    nextCallStarters: translatedStarters,
                    artifact: translatedArtifact,
                    hasTranslatedMoments: true,
                    hasTranslatedStarters: true,
                    hasTranslatedArtifact: true,
                });
                setDisplayKeyMoments(translatedMoments);
                setDisplayCallStarters(translatedStarters);
                setDisplayArtifact(translatedArtifact);
            } catch (err) {
                if (requestId !== translationRequestRef.current) return;
                console.error("Extra details translation failed:", err);
                setTranslationError("Could not translate all story details right now.");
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
                    nextCallStarters: originalCallStarters,
                    ...(originalArtifact ? { artifact: originalArtifact } : {}),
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
            const newCallStarters = Array.isArray(data.nextCallStarters)
                ? data.nextCallStarters
                : originalCallStarters;
            const newArtifact = originalArtifact
                ? sanitizeArtifact(data.artifact)
                : null;

            if (!newSummary && originalSummary) {
                throw new Error("Empty translation returned");
            }

            translationCacheRef.current.set(targetLang, {
                title: newTitle,
                summary: newSummary,
                keyMoments: newKeyMoments,
                nextCallStarters: newCallStarters,
                artifact: newArtifact,
                hasTranslatedMoments: true,
                hasTranslatedStarters: true,
                hasTranslatedArtifact: true,
            });
            setDisplayTitle(newTitle);
            setDisplaySummary(newSummary);
            setDisplayKeyMoments(newKeyMoments);
            setDisplayCallStarters(newCallStarters);
            setDisplayArtifact(newArtifact);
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
            setDisplayCallStarters(originalCallStarters);
            setDisplayArtifact(originalArtifact);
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
            let textToSpeak = displaySummary;
            let speakLang = selectedLang;

            // For Hinglish, speak Devanagari Hindi via Bulbul so pronunciation stays natural
            if (selectedLang === "hinglish") {
                speakLang = "hi-IN";
                if (story.language_code === "hi-IN") {
                    textToSpeak = originalSummary;
                } else {
                    const cachedHindi = translationCacheRef.current.get("hi-IN");
                    if (cachedHindi?.summary) {
                        textToSpeak = cachedHindi.summary;
                    } else {
                        const hiRes = await fetch("/api/translate", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                                text: originalSummary,
                                sourceLanguageCode: story.language_code,
                                targetLanguageCode: "hi-IN",
                            }),
                        });
                        const hiData = await hiRes.json();
                        if (hiRes.ok && hiData?.translatedText) {
                            textToSpeak = hiData.translatedText;
                        }
                    }
                }
            }

            const res = await fetch("/api/speak", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    text: textToSpeak,
                    languageCode: speakLang,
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
            {perspectiveTabs}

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

                {onOpenPassTheMic && (
                    <button
                        type="button"
                        onClick={onOpenPassTheMic}
                        className="btn btn-secondary border-[#DFD3C3] bg-[#FDF9F2] text-sm text-[#9A4A17] hover:border-[#9A4A17] hover:bg-[#F7EEE1]"
                    >
                        Pass the Mic
                    </button>
                )}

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

            <p
                lang={selectedLang === "hinglish" ? "hi-Latn" : selectedLang}
                className="break-words font-serif text-[18px] leading-[1.8]"
            >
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

            {displayArtifact ? (
                <HeirloomArtifactCard artifact={displayArtifact} lang={selectedLang} />
            ) : canDelete ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed border-[#DFD3C3] bg-[#FDF9F2]/70 px-4 py-3">
                    <div>
                        <p className="text-xs font-semibold text-umber">
                            Heirloom Keepsake Card
                        </p>
                        {artifactNotice && (
                            <p className="mt-0.5 text-xs text-umber">{artifactNotice}</p>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={handleExtractArtifact}
                        disabled={isExtractingArtifact}
                        className="rounded-full border border-[#DFD3C3] bg-ivory px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-[#9A4A17] hover:bg-[#FDF9F2] disabled:cursor-wait disabled:opacity-70"
                    >
                        {isExtractingArtifact ? "Extracting..." : "Extract Heirloom Card"}
                    </button>
                </div>
            ) : null}

            {displayCallStarters.length > 0 ? (
                <section className="space-y-3 rounded-2xl border border-terracotta/25 bg-parchment p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-terracotta">
                            For Your Next Real Call
                        </h3>
                        <span className="text-[11px] text-umber">Tap to copy or send</span>
                    </div>
                    <ul className="space-y-2">
                        {displayCallStarters.map((starter, idx) => {
                            const isCopied = copiedStarterIdx === idx;
                            const starterWaUrl = buildStarterWhatsAppUrl({
                                elderName: story.elder_name,
                                starter,
                                shareUrl,
                            });
                            return (
                                <li
                                    key={idx}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-linen bg-ivory px-3.5 py-2.5 sm:flex-nowrap"
                                >
                                    <button
                                        type="button"
                                        onClick={() => handleCopyStarter(starter, idx)}
                                        lang={selectedLang === "hinglish" ? "hi-Latn" : selectedLang}
                                        className="min-w-0 flex-1 text-left text-sm leading-relaxed text-ink transition hover:text-terracotta"
                                        title="Click to copy question"
                                    >
                                        {isCopied ? (
                                            <span className="font-semibold text-emerald-deep">
                                                ✓ Copied!
                                            </span>
                                        ) : (
                                            starter
                                        )}
                                    </button>
                                    <a
                                        href={starterWaUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="shrink-0 rounded-full border border-linen bg-parchment px-3 py-1 text-[11px] font-semibold text-emerald-700 transition hover:border-emerald-700 hover:bg-emerald-50"
                                    >
                                        WhatsApp →
                                    </a>
                                </li>
                            );
                        })}
                    </ul>
                </section>
            ) : canDelete ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed border-linen bg-parchment/60 px-4 py-3">
                    <div>
                        <p className="text-xs font-semibold text-umber">
                            For Your Next Real Call
                        </p>
                        {startersError && (
                            <p className="mt-0.5 text-xs text-red-700">{startersError}</p>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={handleGenerateCallStarters}
                        disabled={isGeneratingStarters}
                        className="rounded-full border border-linen bg-ivory px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-terracotta hover:bg-parchment disabled:cursor-wait disabled:opacity-70"
                    >
                        {isGeneratingStarters ? "Generating..." : "Generate Call Starters"}
                    </button>
                </div>
            ) : null}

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

                    <button
                        type="button"
                        onClick={handleScheduleCall}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-linen bg-ivory px-4 py-2 text-xs font-semibold text-ink shadow-sm transition hover:border-terracotta hover:bg-parchment"
                    >
                        Schedule Call
                    </button>

                    <button
                        type="button"
                        onClick={() => setIsCallCompanionOpen(true)}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-emerald-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-800"
                    >
                        Call Companion →
                    </button>
                </div>
            </div>

            <CallCompanionModal
                isOpen={isCallCompanionOpen}
                onClose={() => setIsCallCompanionOpen(false)}
                storyId={story.id}
                elderName={story.elder_name}
                displayName={
                    story.elder_name.trim().toLowerCase() === "brother"
                        ? "Bhaiya"
                        : story.elder_name.trim().toLowerCase() === "sister"
                            ? "Didi"
                            : story.elder_name
                }
                title={displayTitle || story.prompt_topic}
                summary={displaySummary || originalSummary}
                lang={selectedLang}
                starters={displayCallStarters}
                whatsAppUrl={followUpUrl}
                canLogCall={canDelete}
                onCallLogged={onCallLogged}
            />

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
