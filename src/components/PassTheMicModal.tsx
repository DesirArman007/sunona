"use client";

import { useEffect, useRef, useState } from "react";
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

const QUICK_FAMILY = ["Mummy", "Papa", "Dadi", "Dada", "Didi", "Bhaiya"];

type PassTheMicModalProps = {
    isOpen: boolean;
    onClose: () => void;
    parentStoryId: string;
    parentElderName: string;
    parentTitle: string;
    defaultLanguageCode: string;
    onCreated?: (story: any) => void;
};

export default function PassTheMicModal({
    isOpen,
    onClose,
    parentStoryId,
    parentElderName,
    parentTitle,
    defaultLanguageCode,
    onCreated,
}: PassTheMicModalProps) {
    const [elderName, setElderName] = useState("");
    const [languageCode, setLanguageCode] = useState(defaultLanguageCode || "hi-IN");
    const [isCreating, setIsCreating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [createdLink, setCreatedLink] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const onCloseRef = useRef(onClose);

    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        if (!isOpen) return;

        setElderName("");
        setLanguageCode(defaultLanguageCode || "hi-IN");
        setError(null);
        setCreatedLink(null);
        setCopied(false);

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const handleKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onCloseRef.current();
        };
        window.addEventListener("keydown", handleKey);

        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener("keydown", handleKey);
        };
    }, [isOpen, defaultLanguageCode]);

    if (!isOpen) return null;

    const parentDisplay =
        parentElderName.trim().toLowerCase() === "brother"
            ? "Bhaiya"
            : parentElderName.trim().toLowerCase() === "sister"
                ? "Didi"
                : parentElderName;

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (!elderName.trim() || isCreating) return;

        setIsCreating(true);
        setError(null);

        try {
            const res = await fetch("/api/stories", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    elderName: elderName.trim(),
                    promptTopic: parentTitle,
                    languageCode,
                    parentStoryId,
                }),
            });

            const data = await res.json();
            if (!res.ok) {
                throw new Error(data?.error || "Could not create perspective link");
            }

            const fullUrl = `${window.location.origin}${data.magicLink}`;
            setCreatedLink(fullUrl);
            if (data.story) {
                onCreated?.(data.story);
            }
        } catch (err: any) {
            setError(err?.message || "Something went wrong. Please try again.");
        } finally {
            setIsCreating(false);
        }
    }

    async function handleCopy() {
        if (!createdLink) return;
        await navigator.clipboard.writeText(createdLink);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    }

    const whatsappUrl = createdLink
        ? buildWhatsAppShareUrl({
              elderName: elderName.trim(),
              promptTopic: `Your side of ${parentDisplay}'s story: ${parentTitle}`,
              languageCode,
              magicLink: createdLink,
          })
        : "";

    return (
        <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 backdrop-blur-[2px] sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pass-mic-title"
            onClick={onClose}
        >
            <div
                className="w-full rounded-t-3xl border border-linen bg-ivory shadow-2xl sm:max-w-md sm:rounded-3xl"
                onClick={(e) => e.stopPropagation()}
            >
                <header className="flex items-start justify-between gap-3 border-b border-linen px-5 py-4">
                    <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-terracotta">
                            Multi-Perspective Story
                        </p>
                        <h2
                            id="pass-mic-title"
                            className="font-serif text-xl font-medium text-ink"
                        >
                            Pass the Mic
                        </h2>
                        <p className="mt-0.5 truncate text-xs text-umber">
                            Adding another side to {parentDisplay}&apos;s story
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close modal"
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-linen bg-parchment text-xs font-semibold text-umber transition hover:border-terracotta hover:text-ink"
                    >
                        ✕
                    </button>
                </header>

                <div className="p-5">
                    {!createdLink ? (
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="space-y-2">
                                <label
                                    htmlFor="pass-mic-elder"
                                    className="block text-sm font-semibold text-ink"
                                >
                                    Who should share their side?
                                </label>
                                <input
                                    id="pass-mic-elder"
                                    type="text"
                                    required
                                    placeholder="e.g. Mummy, Papa, Didi"
                                    value={elderName}
                                    onChange={(e) => setElderName(e.target.value)}
                                    className="field text-sm"
                                />
                                <div className="flex flex-wrap gap-1.5">
                                    {QUICK_FAMILY.map((name) => (
                                        <button
                                            key={name}
                                            type="button"
                                            onClick={() => setElderName(name)}
                                            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                                                elderName === name
                                                    ? "border-terracotta bg-terracotta text-white"
                                                    : "border-linen bg-parchment text-umber hover:border-terracotta hover:text-ink"
                                            }`}
                                        >
                                            {name}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label
                                    htmlFor="pass-mic-lang"
                                    className="block text-sm font-semibold text-ink"
                                >
                                    Their language
                                </label>
                                <select
                                    id="pass-mic-lang"
                                    value={languageCode}
                                    onChange={(e) => setLanguageCode(e.target.value)}
                                    className="field text-sm"
                                >
                                    {LANGUAGES.map((lang) => (
                                        <option key={lang.code} value={lang.code}>
                                            {lang.label}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {error && (
                                <p
                                    role="alert"
                                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
                                >
                                    {error}
                                </p>
                            )}

                            <button
                                type="submit"
                                disabled={isCreating || !elderName.trim()}
                                className="btn btn-primary min-h-11 w-full text-sm"
                            >
                                {isCreating
                                    ? "Creating Magic Link..."
                                    : "Create Perspective Link"}
                            </button>
                        </form>
                    ) : (
                        <div className="space-y-4">
                            <p className="font-serif text-lg text-ink">
                                Magic Link ready for {elderName}
                            </p>
                            <input
                                type="text"
                                readOnly
                                value={createdLink}
                                aria-label="Perspective magic link"
                                className="field text-xs text-umber"
                            />
                            <a
                                href={whatsappUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn min-h-11 w-full bg-emerald-deep text-sm text-white hover:bg-green-800"
                            >
                                Send on WhatsApp
                            </a>
                            <div className="grid grid-cols-2 gap-2.5">
                                <button
                                    type="button"
                                    onClick={handleCopy}
                                    className="btn btn-secondary text-sm"
                                >
                                    {copied ? "Copied!" : "Copy Link"}
                                </button>
                                <a
                                    href={createdLink}
                                    className="btn btn-secondary text-sm"
                                >
                                    Open Link
                                </a>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
