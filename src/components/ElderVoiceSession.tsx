"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";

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

type SessionState = "idle" | "recording" | "processing" | "speaking";

export default function ElderVoiceSession({
    story,
    initialTurns,
}: {
    story: Story;
    initialTurns: Turn[];
}) {
    const [turns, setTurns] = useState<Turn[]>(initialTurns);
    const [state, setState] = useState<SessionState>("idle");
    const [error, setError] = useState<string | null>(null);
    const [elapsedSec, setElapsedSec] = useState(0);
    const router = useRouter();
    const [isArchiving, setIsArchiving] = useState(false);


    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);
    const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
    const audioCacheRef = useRef(new Map<string, string>());



    const timerRef = useRef<NodeJS.Timeout | null>(null);

    const labels = UI_LABELS[story.language_code] ?? DEFAULT_LABELS;
    const latestAssistantTurn = [...turns].reverse().find((t) => t.role === "assistant");

    useEffect(() => {
        return () => {
            if (timerRef.current) clearInterval(timerRef.current);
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

    async function handleReplayLatest() {
        if (!latestAssistantTurn || state === "recording" || state === "processing") return;
        setError(null);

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
            audioChunksRef.current = [];

            recorder.ondataavailable = (e) => {
                if (e.data.size > 0) audioChunksRef.current.push(e.data);
            };

            recorder.onstop = async () => {
                stream.getTracks().forEach((track) => track.stop());
                if (timerRef.current) clearInterval(timerRef.current);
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

            recorder.start();
            setState("recording");
            setElapsedSec(0);
            timerRef.current = setInterval(() => setElapsedSec((s) => s + 1), 1000);
        } catch {
            setError("Microphone access is needed. Please tap 'Allow' when your browser asks.");
            setState("idle");
        }
    }

    function stopRecording() {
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
            setError(err.message || "Could not send audio. Please try again.");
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


    const statusText =
        state === "recording"
            ? `${labels.listening} (${elapsedSec}s)`
            : state === "processing"
                ? labels.thinking
                : state === "speaking"
                    ? labels.speaking
                    : labels.tapToSpeak;

    return (
        <main className="min-h-screen bg-amber-50/70 text-stone-900 flex flex-col items-center justify-between px-5 py-8">
            {/* Warm Header */}
            <header className="w-full max-w-lg text-center space-y-1">
                <p className="text-sm font-semibold uppercase tracking-widest text-amber-800">
                    For {story.elder_name}
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 leading-snug">
                    {story.prompt_topic}
                </h1>
            </header>

            {/* Current Prompt Card */}
            <section className="w-full max-w-lg my-6 bg-white rounded-3xl shadow-md border border-amber-200/80 p-6 sm:p-8 text-center space-y-5">
                <p className="text-xl sm:text-2xl leading-relaxed font-medium text-stone-800">
                    {latestAssistantTurn?.content ?? "Tap the microphone below to begin your story."}
                </p>

                <button
                    type="button"
                    onClick={handleReplayLatest}
                    disabled={state === "recording" || state === "processing"}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-amber-100 hover:bg-amber-200 active:scale-95 text-amber-950 font-semibold text-base transition disabled:opacity-40"
                >
                    <span aria-hidden="true">🔊</span>
                    <span>{labels.replay}</span>
                </button>
            </section>

            {/* Giant Accessible Microphone Button */}
            <section className="w-full max-w-lg flex flex-col items-center space-y-5 pb-4">
                {error && (
                    <p
                        role="alert"
                        className="text-center text-red-700 bg-red-50 border border-red-200 rounded-2xl px-4 py-3 text-base font-medium w-full"
                    >
                        {error}
                    </p>
                )}

                <div className="relative flex items-center justify-center">
                    {state === "recording" && (
                        <span className="absolute w-44 h-44 rounded-full bg-red-400/30 animate-ping" />
                    )}
                    {state === "speaking" && (
                        <span className="absolute w-44 h-44 rounded-full bg-amber-400/30 animate-pulse" />
                    )}

                    <button
                        type="button"
                        onClick={handleMicClick}
                        disabled={state === "processing"}
                        aria-label={statusText}
                        className={`relative z-10 w-36 h-36 sm:w-40 sm:h-40 rounded-full flex items-center justify-center shadow-xl transition-transform active:scale-95 focus:outline-none focus:ring-4 focus:ring-amber-400 ${state === "recording"
                            ? "bg-red-600 hover:bg-red-700 text-white"
                            : state === "processing"
                                ? "bg-stone-400 text-white cursor-wait"
                                : "bg-amber-600 hover:bg-amber-700 text-white"
                            }`}
                    >
                        {state === "recording" ? (
                            <span className="w-12 h-12 rounded-lg bg-white" />
                        ) : state === "processing" ? (
                            <span className="w-12 h-12 rounded-full border-4 border-white border-t-transparent animate-spin" />
                        ) : (
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 24 24"
                                fill="currentColor"
                                className="w-16 h-16"
                                aria-hidden="true"
                            >
                                <path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3Zm5-3a1 1 0 1 0-2 0 3 3 0 0 1-6 0 1 1 0 1 0-2 0 5 5 0 0 0 4 4.9V19H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-3.1A5 5 0 0 0 17 11Z" />
                            </svg>
                        )}
                    </button>
                </div>

                <p className="text-lg sm:text-xl font-semibold text-stone-800 text-center min-h-[2rem]">
                    {statusText}
                </p>

                {/* Progress Counter & Save to Vault */}
                <div className="flex flex-col items-center gap-3 pt-1">
                    <p className="text-sm text-stone-500">
                        {Math.floor(turns.length / 2)}{" "}
                        {Math.floor(turns.length / 2) === 1 ? "memory" : "memories"} captured
                    </p>

                    {turns.length >= 2 && (
                        <button
                            type="button"
                            onClick={handleSaveToVault}
                            disabled={isArchiving || state === "recording" || state === "processing"}
                            className="px-6 py-2.5 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-sm font-semibold shadow-sm transition disabled:opacity-50"
                        >
                            {isArchiving ? "Saving to Family Vault..." : "Finish & Save to Family Vault →"}
                        </button>
                    )}
                </div>

            </section>
        </main>
    );
}
