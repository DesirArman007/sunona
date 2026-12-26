"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { buildWhatsAppShareUrl } from "@/lib/whatsapp";
import { createClient } from "@/lib/supabase/client";
import AuthButton from "@/components/AuthButton";

const LANGUAGES = [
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

const QUICK_PROMPTS = [
  { label: "First train journey", topic: "Tell me about your first train journey" },
  { label: "First job & salary", topic: "Tell me about your very first job and salary" },
  { label: "Childhood Diwali", topic: "What was Diwali like when you were a child?" },
  { label: "How you met", topic: "How did the two of you first meet?" },
  { label: "Favorite family recipe", topic: "Tell me about your favorite family recipe" },
];

const DEMO_RELATIONS = [
  "Mummy",
  "Papa",
  "Sister",
  "Dadi",
  "Dada",
  "Brother",
] as const;

const MAX_ICEBREAKER_SECONDS = 15;

export default function HomePage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState(false);

  const [elderName, setElderName] = useState("");
  const [senderName, setSenderName] = useState("");
  const [promptTopic, setPromptTopic] = useState(QUICK_PROMPTS[0].topic);
  const [languageCode, setLanguageCode] = useState("hi-IN");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [selectedRelation, setSelectedRelation] =
    useState<(typeof DEMO_RELATIONS)[number]>("Dadi");
  const [error, setError] = useState<string | null>(null);
  const [createdLink, setCreatedLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Voice Icebreaker recorder state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [icebreakerBlob, setIcebreakerBlob] = useState<Blob | null>(null);
  const [icebreakerPreviewUrl, setIcebreakerPreviewUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("auth_error") === "true") {
      setAuthError(true);
    }
    const nameParam = params.get("name")?.trim();
    if (nameParam) {
      setElderName(nameParam);
    }

    const supabase = createClient();
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      setUser(data.user ?? null);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (icebreakerPreviewUrl) URL.revokeObjectURL(icebreakerPreviewUrl);
    };
  }, [icebreakerPreviewUrl]);

  async function startIcebreakerRecording() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "";

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        if (icebreakerPreviewUrl) URL.revokeObjectURL(icebreakerPreviewUrl);
        setIcebreakerBlob(blob);
        setIcebreakerPreviewUrl(URL.createObjectURL(blob));
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);

      timerRef.current = setInterval(() => {
        setRecordSeconds((prev) => {
          if (prev + 1 >= MAX_ICEBREAKER_SECONDS) {
            stopIcebreakerRecording();
            return MAX_ICEBREAKER_SECONDS;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      setError("Microphone access was blocked. Allow mic permission to record a voice note.");
    }
  }

  function stopIcebreakerRecording() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  }

  function clearIcebreaker() {
    if (icebreakerPreviewUrl) URL.revokeObjectURL(icebreakerPreviewUrl);
    setIcebreakerBlob(null);
    setIcebreakerPreviewUrl(null);
    setRecordSeconds(0);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!elderName.trim() || !promptTopic.trim()) return;
    if (isRecording) stopIcebreakerRecording();

    setLoading(true);
    setError(null);
    setCreatedLink(null);

    try {
      const formData = new FormData();
      formData.append("elderName", elderName.trim());
      if (senderName.trim()) formData.append("senderName", senderName.trim());
      formData.append("promptTopic", promptTopic.trim());
      formData.append("languageCode", languageCode);

      if (icebreakerBlob) {
        const ext = icebreakerBlob.type.includes("mp4") ? "mp4" : "webm";
        formData.append(
          "icebreakerAudio",
          new File([icebreakerBlob], `icebreaker.${ext}`, {
            type: icebreakerBlob.type || "audio/webm",
          })
        );
      }

      const res = await fetch("/api/stories", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create story link");

      const fullUrl = `${window.location.origin}${data.magicLink}`;
      setCreatedLink(fullUrl);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleJudgeDemo() {
    setDemoLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/stories/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ relation: selectedRelation }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to launch demo");

      router.push(data.magicLink);
    } catch (err: any) {
      setError(err.message);
      setDemoLoading(false);
    }
  }

  function handleCopy() {
    if (!createdLink) return;
    navigator.clipboard.writeText(createdLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const whatsappUrl = createdLink
    ? buildWhatsAppShareUrl({
      elderName,
      promptTopic,
      languageCode,
      magicLink: createdLink,
    })
    : "";

  return (
    <main className="min-h-screen px-4 pb-16 sm:px-6">
      <nav className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 border-b border-linen py-4">
        <Link href="/" className="font-serif text-2xl font-semibold">SunoNa</Link>
        <div className="flex flex-wrap items-center gap-2">
          {user && <AuthButton next="/" />}
          <Link href="/vault" className="btn btn-secondary">Family Vault →</Link>
        </div>
      </nav>

      <div className="mx-auto max-w-xl space-y-6 pt-10">
        <header className="space-y-3 text-center">
          <h1 className="font-serif text-4xl font-medium leading-tight text-balance sm:text-5xl">
            Their stories, in their own words
          </h1>
          <p className="leading-relaxed text-umber">
            Send your family a link. No login: they just tap, listen, and speak in their language.
          </p>
        </header>

        {authError && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-center text-sm text-red-800">
            Google sign-in could not be completed. Please try again.
          </p>
        )}

        {authLoading ? (
          <div className="card space-y-4 p-8 text-center">
            <div className="mx-auto h-6 w-48 animate-pulse rounded-full bg-linen/70" />
            <div className="mx-auto h-11 w-44 animate-pulse rounded-full bg-linen/70" />
          </div>
        ) : !user ? (
          <div className="card space-y-5 p-8 text-center sm:p-10">
            <h2 className="font-serif text-2xl font-medium">
              Sign in to create a story link
            </h2>
            <p className="leading-relaxed text-umber">
              Sign in with Google so your family&apos;s stories stay private in your Family Vault. Your family will never need to log in.
            </p>
            <div className="flex justify-center pt-1">
              <AuthButton next="/" />
            </div>
          </div>
        ) : (
        <form onSubmit={handleCreate} className="card space-y-5 p-5 sm:p-8">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="elder" className="block text-sm font-semibold">Who are you asking?</label>
              <input
                id="elder"
                type="text"
                required
                placeholder="e.g. Dadi, Papa, Nani"
                value={elderName}
                onChange={(e) => setElderName(e.target.value)}
                className="field"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="sender" className="block text-sm font-semibold">
                Your name <span className="font-normal text-umber">(optional)</span>
              </label>
              <input
                id="sender"
                type="text"
                placeholder="e.g. Abhishek"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                className="field"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="language" className="block text-sm font-semibold">Their language</label>
            <select id="language" value={languageCode} onChange={(e) => setLanguageCode(e.target.value)} className="field">
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>{lang.label}</option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="topic" className="block text-sm font-semibold">Which story should we ask about?</label>
            <input
              id="topic"
              type="text"
              required
              value={promptTopic}
              onChange={(e) => setPromptTopic(e.target.value)}
              className="field"
            />
            <div className="flex flex-wrap gap-2 pt-1">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => setPromptTopic(q.topic)}
                  aria-pressed={promptTopic === q.topic}
                  className="min-h-9 rounded-full border border-linen bg-parchment px-3 text-sm text-umber hover:border-terracotta aria-pressed:border-terracotta aria-pressed:text-ink"
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          {/* Optional Real Voice Icebreaker */}
          <div className="space-y-2.5 rounded-2xl border border-linen bg-parchment p-4">
            <div className="flex items-center justify-between gap-2">
              <label className="text-sm font-semibold">
                Record a quick voice note <span className="font-normal text-umber">(optional, max 15s)</span>
              </label>
              {isRecording && (
                <span className="text-xs font-semibold text-red-700">
                  ● {recordSeconds}s / {MAX_ICEBREAKER_SECONDS}s
                </span>
              )}
            </div>
            <p className="text-xs text-umber">
              {elderName.trim()
                ? `${elderName.trim()} will hear your real voice first before SunoNa starts asking questions.`
                : "They will hear your real voice first before SunoNa starts asking questions."}
            </p>

            {!icebreakerPreviewUrl ? (
              <button
                type="button"
                onClick={isRecording ? stopIcebreakerRecording : startIcebreakerRecording}
                className={`btn w-full text-sm ${isRecording ? "bg-red-700 text-white hover:bg-red-800" : "btn-secondary"
                  }`}
              >
                {isRecording ? "⏹ Stop Recording" : "🎙️ Record Personal Greeting"}
              </button>
            ) : (
              <div className="space-y-2">
                <audio controls src={icebreakerPreviewUrl} className="h-9 w-full" />
                <div className="flex gap-2">
                  <button type="button" onClick={clearIcebreaker} className="btn btn-secondary flex-1 text-xs">
                    Remove / Re-record
                  </button>
                </div>
              </div>
            )}
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>
          )}

          <button type="submit" disabled={loading || isRecording} className="btn btn-primary min-h-12 w-full text-base">
            {loading ? "Generating Magic Link..." : "Create Magic Link"}
          </button>
        </form>
        )}

        {createdLink && (
          <section className="card space-y-4 p-5 sm:p-8">
            <h2 className="font-serif text-2xl font-medium">Magic Link ready for {elderName}</h2>
            <input type="text" readOnly value={createdLink} aria-label="Magic link" className="field text-sm text-umber" />
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn min-h-12 w-full bg-emerald-deep text-base text-white hover:bg-green-800"
            >
              Send on WhatsApp
            </a>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={handleCopy} className="btn btn-secondary">{copied ? "Copied!" : "Copy"}</button>
              <a href={createdLink} className="btn btn-secondary">Open Link</a>
            </div>
          </section>
        )}

        <div className="space-y-3 border-t border-linen pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-umber">Testing for the hackathon? Skip the form.</p>
            <button type="button" onClick={handleJudgeDemo} disabled={demoLoading} className="btn btn-secondary">
              {demoLoading ? "Launching..." : "Try Demo Story →"}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Choose who the demo story is for">
            {DEMO_RELATIONS.map((relation) => {
              const isSelected = selectedRelation === relation;
              return (
                <button
                  key={relation}
                  type="button"
                  onClick={() => setSelectedRelation(relation)}
                  aria-pressed={isSelected}
                  className={`min-h-8 rounded-full border px-3 text-xs font-medium transition-colors ${
                    isSelected
                      ? "border-terracotta bg-terracotta text-white"
                      : "border-linen bg-ivory text-umber hover:border-terracotta hover:text-ink"
                  }`}
                >
                  {relation}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </main>
  );
}
