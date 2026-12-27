"use client";

import { useState } from "react";
import type { HeirloomArtifact } from "@/lib/artifact";

type HeirloomArtifactCardProps = {
    artifact: HeirloomArtifact;
    lang: string;
};

export default function HeirloomArtifactCard({
    artifact,
    lang,
}: HeirloomArtifactCardProps) {
    const [checkedIngredients, setCheckedIngredients] = useState<number[]>([]);
    const textLang = lang === "hinglish" ? "hi-Latn" : lang;

    function toggleIngredient(idx: number) {
        setCheckedIngredients((prev) =>
            prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
        );
    }

    if (artifact.type === "recipe") {
        return (
            <section
                lang={textLang}
                className="space-y-4 rounded-2xl border border-[#DFD3C3] bg-[#FDF9F2] p-5 shadow-[inset_0_0_0_4px_#FDF9F2,inset_0_0_0_5px_#EAE0D2] sm:p-6"
            >
                <header className="space-y-1.5">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#9A4A17]/25 bg-[#9A4A17]/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#9A4A17]">
                        Family Recipe Card
                    </span>
                    <h3 className="font-serif text-xl font-semibold text-ink sm:text-2xl">
                        {artifact.title}
                    </h3>
                </header>

                {artifact.ingredients.length > 0 && (
                    <div className="space-y-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-umber">
                            Ingredients
                        </h4>
                        <ul className="grid gap-1.5 sm:grid-cols-2">
                            {artifact.ingredients.map((item, idx) => {
                                const isChecked = checkedIngredients.includes(idx);
                                return (
                                    <li key={idx}>
                                        <button
                                            type="button"
                                            role="checkbox"
                                            aria-checked={isChecked}
                                            onClick={() => toggleIngredient(idx)}
                                            className="flex w-full items-start gap-2 rounded-lg px-1.5 py-1 text-left text-sm transition hover:bg-[#F4ECE0]"
                                        >
                                            <span
                                                aria-hidden="true"
                                                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] font-bold transition ${
                                                    isChecked
                                                        ? "border-[#9A4A17] bg-[#9A4A17] text-white"
                                                        : "border-umber/40 bg-white text-transparent"
                                                }`}
                                            >
                                                ✓
                                            </span>
                                            <span
                                                className={
                                                    isChecked
                                                        ? "text-umber line-through"
                                                        : "text-ink"
                                                }
                                            >
                                                {item}
                                            </span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                )}

                {artifact.steps.length > 0 && (
                    <div className="space-y-2 border-t border-[#EAE0D2] pt-3">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-umber">
                            Method
                        </h4>
                        <ol className="space-y-2">
                            {artifact.steps.map((step, idx) => (
                                <li key={idx} className="flex gap-3 text-sm leading-relaxed text-ink">
                                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#9A4A17]/12 text-xs font-bold text-[#9A4A17]">
                                        {idx + 1}
                                    </span>
                                    <span className="pt-0.5">{step}</span>
                                </li>
                            ))}
                        </ol>
                    </div>
                )}
            </section>
        );
    }

    if (artifact.type === "timeline") {
        return (
            <section
                lang={textLang}
                className="space-y-4 rounded-2xl border border-[#DFD3C3] bg-[#FDF9F2] p-5 shadow-[inset_0_0_0_4px_#FDF9F2,inset_0_0_0_5px_#EAE0D2] sm:p-6"
            >
                <header className="space-y-1.5">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#9A4A17]/25 bg-[#9A4A17]/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#9A4A17]">
                        Life Milestones
                    </span>
                    <h3 className="font-serif text-xl font-semibold text-ink sm:text-2xl">
                        {artifact.title}
                    </h3>
                </header>

                <ol className="relative ml-2 space-y-4 border-l-2 border-[#E2CFAF] pl-5">
                    {artifact.events.map((event, idx) => (
                        <li key={idx} className="relative">
                            <span
                                aria-hidden="true"
                                className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 border-[#FDF9F2] bg-[#9A4A17] ring-2 ring-[#E2CFAF]"
                            />
                            {event.label && (
                                <p className="text-xs font-bold uppercase tracking-wider text-[#9A4A17]">
                                    {event.label}
                                </p>
                            )}
                            {event.detail && (
                                <p className="mt-0.5 text-sm leading-relaxed text-ink">
                                    {event.detail}
                                </p>
                            )}
                        </li>
                    ))}
                </ol>
            </section>
        );
    }

    return (
        <section
            lang={textLang}
            className="space-y-4 rounded-2xl border border-[#DFD3C3] bg-[#FDF9F2] p-5 shadow-[inset_0_0_0_4px_#FDF9F2,inset_0_0_0_5px_#EAE0D2] sm:p-6"
        >
            <header className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#9A4A17]/25 bg-[#9A4A17]/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#9A4A17]">
                    Family Wisdom
                </span>
                <h3 className="font-serif text-xl font-semibold text-ink sm:text-2xl">
                    {artifact.title}
                </h3>
            </header>

            {artifact.quote && (
                <blockquote className="rounded-xl border-l-4 border-[#9A4A17] bg-ivory px-4 py-3 font-serif text-lg italic leading-relaxed text-ink">
                    “{artifact.quote}”
                </blockquote>
            )}

            {artifact.lessons.length > 0 && (
                <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-umber">
                        Key Takeaways
                    </h4>
                    <ul className="space-y-1.5">
                        {artifact.lessons.map((lesson, idx) => (
                            <li
                                key={idx}
                                className="flex items-start gap-2 text-sm leading-relaxed text-ink"
                            >
                                <span
                                    aria-hidden="true"
                                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#9A4A17]"
                                />
                                <span>{lesson}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </section>
    );
}
