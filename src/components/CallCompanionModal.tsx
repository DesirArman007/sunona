"use client";

import { useEffect, useRef, useState } from "react";

export type CallLogRecord = {
    id: string;
    story_id: string | null;
    family_member_name: string;
    notes: string | null;
    called_at: string;
};

type CallCompanionModalProps = {
    isOpen: boolean;
    onClose: () => void;
    storyId: string;
    elderName: string;
    displayName: string;
    title: string;
    summary: string;
    lang: string;
    starters: string[];
    whatsAppUrl: string;
    canLogCall: boolean;
    onCallLogged?: (callLog: CallLogRecord) => void;
};

export default function CallCompanionModal({
    isOpen,
    onClose,
    storyId,
    elderName,
    displayName,
    title,
    summary,
    lang,
    starters,
    whatsAppUrl,
    canLogCall,
    onCallLogged,
}: CallCompanionModalProps) {
    const [checkedIndices, setCheckedIndices] = useState<number[]>([]);
    const [notes, setNotes] = useState("");
    const [isLogging, setIsLogging] = useState(false);
    const [logError, setLogError] = useState<string | null>(null);
    const [loggedSuccess, setLoggedSuccess] = useState(false);
    const onCloseRef = useRef(onClose);

    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        if (!isOpen) return;

        setCheckedIndices([]);
        setNotes("");
        setLogError(null);
        setLoggedSuccess(false);

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") onCloseRef.current();
        };
        window.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [isOpen]);

    if (!isOpen) return null;

    const textLang = lang === "hinglish" ? "hi-Latn" : lang;
    const askedCount = checkedIndices.length;

    function toggleStarter(idx: number) {
        setCheckedIndices((prev) =>
            prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
        );
    }

    async function handleLogCall() {
        if (isLogging || loggedSuccess) return;
        setIsLogging(true);
        setLogError(null);

        try {
            const res = await fetch("/api/calls", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    storyId,
                    familyMemberName: elderName,
                    notes: notes.trim() || undefined,
                }),
            });

            const data = await res.json();
            if (!res.ok || !data?.callLog) {
                throw new Error(data?.error || "Could not log call");
            }

            setLoggedSuccess(true);
            onCallLogged?.(data.callLog);

            setTimeout(() => {
                onClose();
            }, 1200);
        } catch (err: any) {
            setLogError(err?.message || "Could not log call right now.");
        } finally {
            setIsLogging(false);
        }
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 backdrop-blur-[2px] sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="call-companion-title"
            onClick={onClose}
        >
            <div
                className="flex h-[100dvh] w-full flex-col bg-parchment shadow-2xl sm:h-auto sm:max-h-[88dvh] sm:max-w-lg sm:rounded-3xl sm:border sm:border-linen"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <header className="flex flex-wrap items-center justify-between gap-3 border-b border-linen bg-ivory px-5 py-4 sm:rounded-t-3xl">
                    <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-terracotta">
                            Live Call Sheet
                        </p>
                        <h2
                            id="call-companion-title"
                            className="truncate font-serif text-xl font-medium text-ink"
                        >
                            Call Companion — {displayName}
                        </h2>
                    </div>

                    <div className="flex items-center gap-2">
                        <a
                            href={whatsAppUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-800"
                        >
                            Open WhatsApp
                        </a>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close Call Companion"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-linen bg-parchment text-sm font-semibold text-umber transition hover:border-terracotta hover:text-ink"
                        >
                            ✕
                        </button>
                    </div>
                </header>

                {/* Scrollable Body */}
                <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
                    {/* Story Context Recap */}
                    <section className="space-y-2 rounded-2xl border border-linen bg-ivory p-4">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-umber">
                            Story Recap
                        </p>
                        <h3
                            lang={textLang}
                            className="font-serif text-lg font-medium leading-snug text-ink"
                        >
                            {title}
                        </h3>
                        {summary && (
                            <p
                                lang={textLang}
                                className="line-clamp-4 text-sm leading-relaxed text-umber"
                            >
                                {summary}
                            </p>
                        )}
                    </section>

                    {/* Interactive Call Starters */}
                    {starters.length > 0 ? (
                        <section className="space-y-3">
                            <div className="flex items-center justify-between gap-2">
                                <h3 className="text-xs font-bold uppercase tracking-wider text-terracotta">
                                    Questions to Ask
                                </h3>
                                <span className="rounded-full bg-ivory px-2.5 py-0.5 text-xs font-semibold text-umber border border-linen tabular-nums">
                                    {askedCount} / {starters.length} asked
                                </span>
                            </div>

                            <ul className="space-y-2.5">
                                {starters.map((starter, idx) => {
                                    const isChecked = checkedIndices.includes(idx);
                                    return (
                                        <li key={idx}>
                                            <button
                                                type="button"
                                                role="checkbox"
                                                aria-checked={isChecked}
                                                onClick={() => toggleStarter(idx)}
                                                className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition ${
                                                    isChecked
                                                        ? "border-emerald-700/40 bg-emerald-50/60"
                                                        : "border-linen bg-ivory hover:border-terracotta"
                                                }`}
                                            >
                                                <span
                                                    aria-hidden="true"
                                                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-xs font-bold transition ${
                                                        isChecked
                                                            ? "border-emerald-700 bg-emerald-700 text-white"
                                                            : "border-umber/40 bg-parchment text-transparent"
                                                    }`}
                                                >
                                                    ✓
                                                </span>
                                                <span
                                                    lang={textLang}
                                                    className={`flex-1 text-sm leading-relaxed ${
                                                        isChecked
                                                            ? "text-umber line-through"
                                                            : "text-ink"
                                                    }`}
                                                >
                                                    {starter}
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </section>
                    ) : (
                        <p className="rounded-2xl border border-dashed border-linen bg-ivory/70 px-4 py-3 text-sm text-umber">
                            Ask {displayName} to share a little more about what happened next, or who else was there with them.
                        </p>
                    )}

                    {/* Quick Note Input (owners only) */}
                    {canLogCall && (
                        <section className="space-y-2">
                            <label
                                htmlFor="call-companion-note"
                                className="block text-xs font-semibold text-umber"
                            >
                                Call note
                            </label>
                            <input
                                id="call-companion-note"
                                type="text"
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder="Quick note from this call (optional)..."
                                disabled={isLogging || loggedSuccess}
                                className="field text-sm"
                            />
                        </section>
                    )}

                    {logError && (
                        <p
                            role="alert"
                            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
                        >
                            {logError}
                        </p>
                    )}

                    {loggedSuccess && (
                        <p
                            role="status"
                            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-sm font-semibold text-emerald-800"
                        >
                            Call logged! Family Circle updated.
                        </p>
                    )}
                </div>

                {/* Sticky Footer */}
                <footer className="border-t border-linen bg-ivory px-5 py-4 sm:rounded-b-3xl">
                    {canLogCall ? (
                        <button
                            type="button"
                            onClick={handleLogCall}
                            disabled={isLogging || loggedSuccess}
                            className="btn btn-primary min-h-12 w-full text-base"
                        >
                            {loggedSuccess
                                ? "Call Logged ✓"
                                : isLogging
                                    ? "Logging Call..."
                                    : "Done — Log Call"}
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={onClose}
                            className="btn btn-secondary min-h-11 w-full"
                        >
                            Close
                        </button>
                    )}
                </footer>
            </div>
        </div>
    );
}
