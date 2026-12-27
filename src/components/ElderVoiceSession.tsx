"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import LiveWaveform from "@/components/LiveWaveform";

type Turn = {
    id?: string;
    role: "user" | "assistant";
    content: string;
    turn_index: number;
};

type Story = {
    id: string;
    slug: string;
    elder_name: string;
    sender_name?: string | null;
    icebreaker_audio_url?: string | null;
    prompt_topic: string;
    language_code: string;
    status: string;
};

const UI_LABELS: Record<
    string,
    { tapToSpeak: string; listening: string; thinking: string; speaking: string; replay: string }
> = {
    "hi-IN": { tapToSpeak: "बोलने के लिए दबाएं", listening: "सुन रहे हैं... रोकने के लिए दबाएं", thinking: "जवाब तैयार हो रहा है...", speaking: "सुनिए...", replay: "दोबारा सुनें" },
    "bn-IN": { tapToSpeak: "কথা বলতে চাপুন", listening: "শুনছি... থামতে চাপুন", thinking: "উত্তর তৈরি হচ্ছে...", speaking: "শুনুন...", replay: "আবার শুনুন" },
    "ta-IN": { tapToSpeak: "பேச அழுத்தவும்", listening: "கேட்கிறேன்... நிறுத்த அழுத்தவும்", thinking: "பதில் தயாராகிறது...", speaking: "கேளுங்கள்...", replay: "மீண்டும் கேளுங்கள்" },
    "te-IN": { tapToSpeak: "మాట్లాడటానికి నొక్కండి", listening: "వింటున్నాను... ఆపడానికి నొక్కండి", thinking: "సమాధానం సిద్ధమవుతోంది...", speaking: "వినండి...", replay: "మళ్ళీ వినండి" },
    "mr-IN": { tapToSpeak: "बोलण्यासाठी दाबा", listening: "ऐकत आहे... थांबण्यासाठी दाबा", thinking: "उत्तर तयार होत आहे...", speaking: "ऐका...", replay: "पुन्हा ऐका" },
    "gu-IN": { tapToSpeak: "બોલવા માટે દબાવો", listening: "સાંભળું છું... રોકવા દબાવો", thinking: "જવાબ તૈયાર થાય છે...", speaking: "સાંભળો...", replay: "ફરી સાંભળો" },
    "kn-IN": { tapToSpeak: "ಮಾತನಾಡಲು ಒತ್ತಿರಿ", listening: "ಕೇಳಿಸಿಕೊಳ್ಳುತ್ತಿದ್ದೇನೆ... ನಿಲ್ಲಿಸಲು ಒತ್ತಿರಿ", thinking: "ಉತ್ತರ ಸಿದ್ಧವಾಗುತ್ತಿದೆ...", speaking: "ಕೇಳಿ...", replay: "ಮತ್ತೆ ಕೇಳಿ" },
    "ml-IN": { tapToSpeak: "സംസാരിക്കാൻ അമർത്തുക", listening: "കേൾക്കുന്നു... നിർത്താൻ അമർത്തുക", thinking: "മറുപടി തയ്യാറാകുന്നു...", speaking: "കേൾക്കുക...", replay: "വീണ്ടും കേൾക്കുക" },
    "pa-IN": { tapToSpeak: "ਬੋਲਣ ਲਈ ਦਬਾਓ", listening: "ਸੁਣ ਰਹੇ ਹਾਂ... ਰੋਕਣ ਲਈ ਦਬਾਓ", thinking: "ਜਵਾਬ ਤਿਆਰ ਹੋ ਰਿਹਾ ਹੈ...", speaking: "ਸੁਣੋ...", replay: "ਦੁਬਾਰਾ ਸੁਣੋ" },
    "od-IN": { tapToSpeak: "କହିବାକୁ ଦବାନ୍ତୁ", listening: "ଶୁଣୁଛି... ବନ୍ଦ କରିବାକୁ ଦବାନ୍ତୁ", thinking: "ଉତ୍ତର ପ୍ରସ୍ତୁତ ହେଉଛି...", speaking: "ଶୁଣନ୍ତୁ...", replay: "ପୁଣି ଶୁଣନ୍ତୁ" },
};

const DEFAULT_LABELS = {
    tapToSpeak: "Tap to Speak",
    listening: "Listening... Tap to Stop",
    thinking: "Thinking...",
    speaking: "Listening to reply...",
    replay: "Play Question",
};

const MAX_RECORDING_SECONDS = 28;
const FINAL_WARNING_SECONDS = 5;

function formatTimer(seconds: number): string {
    const clamped = Math.max(0, Math.min(seconds, MAX_RECORDING_SECONDS));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function formatTurnError(rawMessage?: string): string {
    const msg = rawMessage ?? "";
    if (/duration|exceeds|maximum limit|too long|30\s*second/i.test(msg)) {
        return "Recording was a bit too long—please keep each answer under 28 seconds";
    }
    return msg || "Could not send audio. Please try again.";
}

type SessionState = "idle" | "recording" | "processing" | "speaking";

type ParentStoryContext = {
    elderName: string;
    title: string;
};

const RELATION_DISPLAY_MAP: Record<string, string> = {
    brother: "Bhaiya",
    sister: "Didi",
    mom: "Mummy",
    mother: "Mummy",
    dad: "Papa",
    father: "Papa",
};

function getDisplayName(rawName: string): string {
    const trimmed = rawName.trim();
    return RELATION_DISPLAY_MAP[trimmed.toLowerCase()] ?? trimmed;
}

export default function ElderVoiceSession({
    story,
    initialTurns,
    parentStory,
}: {
    story: Story;
    initialTurns: Turn[];
    parentStory?: ParentStoryContext | null;
}) {
    const [turns, setTurns] = useState<Turn[]>(initialTurns);
    const [state, setState] = useState<SessionState>("idle");
    const [error, setError] = useState<string | null>(null);
    const [elapsedSec, setElapsedSec] = useState(0);
    const router = useRouter();
    const [isArchiving, setIsArchiving] = useState(false);

    // Real Voice Icebreaker state
    const [isPlayingIcebreaker, setIsPlayingIcebreaker] = useState(false);
    const [icebreakerPlayed, setIcebreakerPlayed] = useState(false);
    const [activeStream, setActiveStream] = useState<MediaStream | null>(null);

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);
    const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
    const audioCacheRef = useRef(new Map<string, string>());
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const maxTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const streamRef = useRef<MediaStream | null>(null);

    const labels = UI_LABELS[story.language_code] ?? DEFAULT_LABELS;
    const latestAssistantTurn = [...turns].reverse().find((t) => t.role === "assistant");
    const senderLabel = story.sender_name?.trim() || "Your family";

    function clearRecordingTimers() {
        if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
        }
        if (maxTimerRef.current) {
            clearTimeout(maxTimerRef.current);
            maxTimerRef.current = null;
        }
    }

    useEffect(() => {
        return () => {
            clearRecordingTimers();
            if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
                mediaRecorderRef.current.onstop = null;
                mediaRecorderRef.current.stop();
            }
            streamRef.current?.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
            audioPlayerRef.current?.pause();
        };
    }, []);

    function playBase64Wav(base64: string) {
        if (audioPlayerRef.current) {
            audioPlayerRef.current.pause();
        }
        const audio = new Audio(`data:audio/wav;base64,${base64}`);
        audioPlayerRef.current = audio;
        setState("speaking");

        audio.onended = () => setState("idle");
        audio.onerror = () => {
            setError("Could not play audio. Tap 'Play Question' to try again.");
            setState("idle");
        };

        audio.play().catch(() => {
            setState("idle");
        });
    }

    function handlePlayIcebreaker() {
        if (!story.icebreaker_audio_url || state === "recording" || state === "processing") return;
        setError(null);

        if (isPlayingIcebreaker && audioPlayerRef.current) {
            audioPlayerRef.current.pause();
            setIsPlayingIcebreaker(false);
            setState("idle");
            return;
        }

        if (audioPlayerRef.current) {
            audioPlayerRef.current.pause();
        }

        const audio = new Audio(story.icebreaker_audio_url);
        audioPlayerRef.current = audio;
        setIsPlayingIcebreaker(true);
        setState("speaking");

        audio.onended = () => {
            setIsPlayingIcebreaker(false);
            const wasFirstPlay = !icebreakerPlayed;
            setIcebreakerPlayed(true);
            setState("idle");

            // Seamlessly hand off to SunoNa's opening question after the family voice note
            if (wasFirstPlay && turns.length <= 1) {
                handleReplayLatest();
            }
        };

        audio.onerror = () => {
            setIsPlayingIcebreaker(false);
            setState("idle");
            setError("Could not play voice note. Please try again.");
        };

        audio.play().catch(() => {
            setIsPlayingIcebreaker(false);
            setState("idle");
        });
    }

    async function handleReplayLatest() {
        if (!latestAssistantTurn || state === "recording" || state === "processing") return;
        setError(null);
        setIsPlayingIcebreaker(false);

        const cachedAudio = audioCacheRef.current.get(latestAssistantTurn.content);
        if (cachedAudio) {
            playBase64Wav(cachedAudio);
            return;
        }

        setState("processing");

        try {
            const res = await fetch("/api/speak", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    text: latestAssistantTurn.content,
                    languageCode: story.language_code,
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Failed to generate audio");

            if (data.audioBase64) {
                audioCacheRef.current.set(latestAssistantTurn.content, data.audioBase64);
                playBase64Wav(data.audioBase64);
            } else {
                setState("idle");
            }
        } catch (err: any) {
            setError(err.message);
            setState("idle");
        }
    }

    async function startRecording() {
        setError(null);
        setIsPlayingIcebreaker(false);
        if (audioPlayerRef.current) {
            audioPlayerRef.current.pause();
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

            // Pick the best MIME type supported by Chrome, Edge, and Safari/iOS
            const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
                ? "audio/webm;codecs=opus"
                : MediaRecorder.isTypeSupported("audio/webm")
                    ? "audio/webm"
                    : "audio/mp4";

            const recorder = new MediaRecorder(stream, { mimeType });
            mediaRecorderRef.current = recorder;
            streamRef.current = stream;
            audioChunksRef.current = [];
            setActiveStream(stream);

            recorder.ondataavailable = (e) => {
                if (e.data.size > 0) audioChunksRef.current.push(e.data);
            };

            recorder.onstop = async () => {
                clearRecordingTimers();
                stream.getTracks().forEach((track) => track.stop());
                if (streamRef.current === stream) {
                    streamRef.current = null;
                }
                setActiveStream(null);
                setElapsedSec(0);

                const ext = mimeType.includes("mp4") ? "mp4" : "webm";
                const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });

                if (audioBlob.size < 1000) {
                    setError("Recording was too short. Please tap and speak for a few seconds.");
                    setState("idle");
                    return;
                }

                await sendAudioTurn(audioBlob, `recording.${ext}`);
            };

            clearRecordingTimers();
            const startedAt = Date.now();
            recorder.start();
            setState("recording");
            setElapsedSec(0);

            timerRef.current = setInterval(() => {
                const elapsed = Math.floor((Date.now() - startedAt) / 1000);
                if (elapsed >= MAX_RECORDING_SECONDS) {
                    setElapsedSec(MAX_RECORDING_SECONDS);
                    stopRecording();
                } else {
                    setElapsedSec(elapsed);
                }
            }, 250);

            maxTimerRef.current = setTimeout(() => {
                setElapsedSec(MAX_RECORDING_SECONDS);
                stopRecording();
            }, MAX_RECORDING_SECONDS * 1000);
        } catch {
            clearRecordingTimers();
            setError("Microphone access is needed. Please tap 'Allow' when your browser asks.");
            setState("idle");
        }
    }

    function stopRecording() {
        clearRecordingTimers();
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
            mediaRecorderRef.current.stop();
        }
    }

    async function sendAudioTurn(blob: Blob, filename: string) {
        setState("processing");
        setError(null);

        try {
            const formData = new FormData();
            formData.append("audio", blob, filename);

            const res = await fetch(`/api/stories/${story.slug}/turn`, {
                method: "POST",
                body: formData,
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Something went wrong");

            setTurns((prev) => [
                ...prev,
                { role: "user", content: data.userTranscript, turn_index: prev.length },
                { role: "assistant", content: data.assistantReply, turn_index: prev.length + 1 },
            ]);

            if (data.audioBase64) {
                if (data.assistantReply) {
                    audioCacheRef.current.set(data.assistantReply, data.audioBase64);
                }
                playBase64Wav(data.audioBase64);
            } else {
                setState("idle");
            }
        } catch (err: any) {
            setError(formatTurnError(err?.message));
            setState("idle");
        }
    }

    function handleMicClick() {
        if (state === "recording") {
            stopRecording();
        } else if (state === "idle" || state === "speaking") {
            startRecording();
        }
    }

    async function handleSaveToVault() {
        if (isArchiving) return;
        setIsArchiving(true);
        setError(null);

        try {
            const res = await fetch(`/api/stories/${story.slug}/archive`, {
                method: "POST",
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Could not save story");
            router.push("/vault");
        } catch (err: any) {
            setError(err.message);
            setIsArchiving(false);
        }
    }

    const isNearLimit =
        state === "recording" &&
        elapsedSec >= MAX_RECORDING_SECONDS - FINAL_WARNING_SECONDS;

    const statusText =
        state === "recording"
            ? labels.listening
            : state === "processing"
                ? labels.thinking
                : state === "speaking"
                    ? labels.speaking
                    : labels.tapToSpeak;

    return (
        <main className="flex min-h-[100dvh] flex-col items-center justify-center px-4 py-8 sm:py-10">
            <div className="mx-auto w-full max-w-lg">
                <header className="mb-6 text-center">
                    <p className="text-xs font-semibold uppercase tracking-wide text-umber">For {story.elder_name}</p>
                    <h1 className="mt-1 line-clamp-2 font-serif text-lg font-medium leading-snug">{story.prompt_topic}</h1>
                </header>

                {story.icebreaker_audio_url && (
                    <section className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-terracotta/40 bg-parchment px-4 py-3">
                        <div className="min-w-0">
                            <p className="text-xs font-semibold uppercase tracking-wide text-umber">
                                Voice note from {senderLabel}
                            </p>
                            <p className="truncate text-sm font-medium">
                                {isPlayingIcebreaker
                                    ? "Playing personal greeting..."
                                    : icebreakerPlayed
                                        ? "Listen again anytime"
                                        : "Tap to hear why they asked"}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={handlePlayIcebreaker}
                            disabled={state === "recording" || state === "processing"}
                            className={`btn shrink-0 px-4 text-sm ${isPlayingIcebreaker ? "bg-ink text-white" : "btn-primary"
                                }`}
                        >
                            {isPlayingIcebreaker ? "⏹ Stop" : "▶ Play"}
                        </button>
                    </section>
                )}

                <section className="card flex w-full flex-col items-center gap-5 p-6 text-center sm:p-8">
                    <p
                        lang={latestAssistantTurn ? story.language_code : "en"}
                        className="font-serif text-xl font-medium leading-relaxed sm:text-2xl"
                    >
                        {latestAssistantTurn?.content ?? "Tap the microphone below to begin your story."}
                    </p>
                    <button
                        type="button"
                        onClick={handleReplayLatest}
                        disabled={state === "recording" || state === "processing"}
                        className="btn btn-secondary text-sm sm:text-base"
                    >
                        <span aria-hidden="true">🔊</span>
                        {labels.replay}
                    </button>
                </section>

                {error && (
                    <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-center text-sm text-red-800">
                        {error}
                    </p>
                )}

                <section className="mt-4 flex flex-col items-center gap-3">
                    {parentStory && (
                        <div className="mb-1 w-full rounded-2xl border border-[#DFD3C3] bg-[#FDF9F2] px-4 py-2.5 text-center">
                            <p className="text-xs font-semibold text-[#9A4A17]">
                                Adding your side to {getDisplayName(parentStory.elderName)}&apos;s story
                            </p>
                            <p className="mt-0.5 truncate font-serif text-sm text-umber">
                                {parentStory.title}
                            </p>
                        </div>
                    )}
                    <LiveWaveform stream={activeStream} isRecording={state === "recording"} />
                    <button
                        type="button"
                        onClick={handleMicClick}
                        disabled={state === "processing"}
                        aria-label={statusText}
                        className={`flex h-24 w-24 items-center justify-center rounded-full border-4 border-ivory text-white shadow-album active:scale-95 sm:h-28 sm:w-28 ${state === "recording"
                                ? "ring-pulse bg-terracotta-dark"
                                : state === "processing"
                                    ? "breathe cursor-wait bg-umber"
                                    : state === "speaking"
                                        ? "breathe bg-umber"
                                        : "bg-terracotta hover:bg-terracotta-dark"
                            }`}
                    >
                        {state === "recording" ? (
                            <span className="h-8 w-8 rounded-md bg-white sm:h-9 sm:w-9" />
                        ) : (
                            <svg viewBox="0 0 24 24" fill="currentColor" className="h-10 w-10 sm:h-12 sm:w-12" aria-hidden="true">
                                <path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3Zm5-3a1 1 0 1 0-2 0 3 3 0 0 1-6 0 1 1 0 1 0-2 0 5 5 0 0 0 4 4.9V19H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-3.1A5 5 0 0 0 17 11Z" />
                            </svg>
                        )}
                    </button>
                    <p aria-live="polite" className="text-center text-base font-semibold">{statusText}</p>
                    <p
                        className={`h-5 font-mono text-xs tabular-nums transition-opacity duration-200 ${
                            state === "recording" ? "opacity-100" : "opacity-0"
                        } ${isNearLimit ? "font-semibold text-amber-700" : "text-umber"}`}
                    >
                        {formatTimer(elapsedSec)} / {formatTimer(MAX_RECORDING_SECONDS)}
                    </p>
                    <p className="text-sm text-umber">
                        {Math.floor(turns.length / 2)}{" "}
                        {Math.floor(turns.length / 2) === 1 ? "memory" : "memories"} captured
                    </p>
                </section>

                {turns.length >= 2 && (
                    <button
                        type="button"
                        onClick={handleSaveToVault}
                        disabled={isArchiving || state === "recording" || state === "processing"}
                        className="btn mt-6 min-h-12 w-full bg-ink text-white"
                    >
                        {isArchiving ? "Saving to Family Vault..." : "Finish & Save to Family Vault →"}
                    </button>
                )}
            </div>
        </main>
    );
}
