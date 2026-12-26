"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { buildWhatsAppShareUrl } from "@/lib/whatsapp";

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
  "Tell me about your first train journey",
  "How did you and Dada/Nana first meet?",
  "What was your favorite childhood festival?",
  "Tell me about your very first job or salary",
];

export default function HomePage() {
  const router = useRouter();
  const [elderName, setElderName] = useState("");
  const [promptTopic, setPromptTopic] = useState(QUICK_PROMPTS[0]);
  const [languageCode, setLanguageCode] = useState("hi-IN");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdLink, setCreatedLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!elderName.trim() || !promptTopic.trim()) return;

    setLoading(true);
    setError(null);
    setCreatedLink(null);

    try {
      const res = await fetch("/api/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          elderName: elderName.trim(),
          promptTopic: promptTopic.trim(),
          languageCode,
        }),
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
      const res = await fetch("/api/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          elderName: "Dadi",
          promptTopic: "Tell me about your first train journey",
          languageCode,
        }),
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
    <main className="min-h-screen bg-amber-50/60 text-stone-900 flex flex-col items-center justify-center px-5 py-12">

      <nav className="w-full max-w-2xl mx-auto flex items-center justify-between pb-6">
        <Link href="/" className="text-xl font-bold text-amber-900 tracking-tight">
          SunoNa
        </Link>
        <Link
          href="/vault"
          className="px-4 py-2 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-950 font-semibold text-sm transition"
        >
          Family Vault →
        </Link>
      </nav>

      <div className="w-full max-w-xl space-y-8">
        {/* Hero */}
        <header className="text-center space-y-3">
          <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-semibold tracking-wide uppercase">
            Voice-First Family Story Bridge
          </span>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-stone-900">
            SunoNa
          </h1>
          <p className="text-stone-600 text-lg">
            Send a zero-login magic link to your parents or grandparents. Our warm AI interviewer listens in their native language and preserves their stories forever.
          </p>
        </header>

        {/* 1-Click Judge Demo Banner */}
        <div className="bg-amber-900 text-amber-50 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-md">
          <div>
            <p className="font-bold text-base">Testing for the hackathon?</p>
            <p className="text-amber-200 text-sm">
              Skip the form and try a live voice interview in 1 click.
            </p>
          </div>
          <button
            type="button"
            onClick={handleJudgeDemo}
            disabled={demoLoading}
            className="shrink-0 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-sm transition disabled:opacity-50"
          >
            {demoLoading ? "Launching..." : "Try Demo Story →"}
          </button>
        </div>

        {/* Create Magic Link Form */}
        <form
          onSubmit={handleCreate}
          className="bg-white rounded-3xl shadow-md border border-amber-200/80 p-6 sm:p-8 space-y-5"
        >
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-stone-700">
              Who are you asking?
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Dadi, Papa, Nani"
              value={elderName}
              onChange={(e) => setElderName(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-semibold text-stone-700">
              Their Preferred Language (10 Indian Languages)
            </label>
            <select
              value={languageCode}
              onChange={(e) => setLanguageCode(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-4 py-3 text-base bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-semibold text-stone-700">
              What story should we ask them about?
            </label>
            <input
              type="text"
              required
              value={promptTopic}
              onChange={(e) => setPromptTopic(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            <div className="flex flex-wrap gap-2 pt-1">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setPromptTopic(q)}
                  className="text-xs px-3 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 transition"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-base shadow transition disabled:opacity-50"
          >
            {loading ? "Generating Magic Link..." : "Create Magic Link"}
          </button>
        </form>

        {/* Shareable Magic Link Output */}
        {createdLink && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 space-y-4">
            <p className="font-bold text-emerald-950">
              Magic Link Ready for {elderName}!
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={createdLink}
                className="w-full rounded-xl bg-white border border-emerald-300 px-3 py-2 text-sm text-stone-700"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="shrink-0 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold"
              >
                {copied ? "Copied!" : "Copy"}
              </button>
            </div>
            <div className="flex flex-wrap gap-3">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 text-center py-2.5 rounded-xl bg-green-600 hover:bg-green-700 text-white font-semibold text-sm transition"
              >
                Send on WhatsApp
              </a>
              <a
                href={createdLink}
                className="flex-1 text-center py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-semibold text-sm transition"
              >
                Open Link Now →
              </a>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
