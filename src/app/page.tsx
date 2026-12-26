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
  { label: "First train journey", topic: "Tell me about your first train journey" },
  { label: "First job & salary", topic: "Tell me about your very first job and salary" },
  { label: "Childhood Diwali", topic: "What was Diwali like when you were a child?" },
  { label: "How you met", topic: "How did the two of you first meet?" },
  { label: "Favorite family recipe", topic: "Tell me about your favorite family recipe" },
];

export default function HomePage() {
  const router = useRouter();
  const [elderName, setElderName] = useState("");
  const [promptTopic, setPromptTopic] = useState(QUICK_PROMPTS[0].topic);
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
    <main className="min-h-screen px-4 pb-16 sm:px-6">
      <nav className="mx-auto flex max-w-3xl items-center justify-between border-b border-linen py-4">
        <Link href="/" className="font-serif text-2xl font-semibold">SunoNa</Link>
        <Link href="/vault" className="btn btn-secondary">Family Vault →</Link>
      </nav>

      <div className="mx-auto max-w-xl space-y-6 pt-10">
        <header className="space-y-3 text-center">
          <h1 className="font-serif text-4xl font-medium leading-tight text-balance sm:text-5xl">
            Their stories, in their own words
          </h1>
          <p className="leading-relaxed text-umber">
            Send your parents or grandparents a link. No login: they just tap, listen and speak in their language.
          </p>
        </header>

        <form onSubmit={handleCreate} className="card space-y-5 p-5 sm:p-8">
          <div className="space-y-2">
            <label htmlFor="elder" className="block text-sm font-semibold">Who are you asking?</label>
            <input id="elder" type="text" required placeholder="e.g. Dadi, Papa, Nani" value={elderName}
              onChange={(e) => setElderName(e.target.value)} className="field" />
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
            <input id="topic" type="text" required value={promptTopic}
              onChange={(e) => setPromptTopic(e.target.value)} className="field" />
            <div className="flex flex-wrap gap-2 pt-1">
              {QUICK_PROMPTS.map((q) => (
                <button key={q.label} type="button" onClick={() => setPromptTopic(q.topic)}
                  aria-pressed={promptTopic === q.topic}
                  className="min-h-9 rounded-full border border-linen bg-parchment px-3 text-sm text-umber hover:border-terracotta aria-pressed:border-terracotta aria-pressed:text-ink">
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>
          )}

          <button type="submit" disabled={loading} className="btn btn-primary min-h-12 w-full text-base">
            {loading ? "Generating Magic Link..." : "Create Magic Link"}
          </button>
        </form>

        {createdLink && (
          <section className="card space-y-4 p-5 sm:p-8">
            <h2 className="font-serif text-2xl font-medium">Magic Link ready for {elderName}</h2>
            <input type="text" readOnly value={createdLink} aria-label="Magic link" className="field text-sm text-umber" />
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer"
              className="btn min-h-12 w-full bg-emerald-deep text-base text-white hover:bg-green-800">
              Send on WhatsApp
            </a>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={handleCopy} className="btn btn-secondary">{copied ? "Copied!" : "Copy"}</button>
              <a href={createdLink} className="btn btn-secondary">Open Link</a>
            </div>
          </section>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-linen pt-5">
          <p className="text-sm text-umber">Testing for the hackathon? Skip the form.</p>
          <button type="button" onClick={handleJudgeDemo} disabled={demoLoading} className="btn btn-secondary">
            {demoLoading ? "Launching..." : "Try Demo Story →"}
          </button>
        </div>
      </div>
    </main>
  );
}
