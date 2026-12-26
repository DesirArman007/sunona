"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type PendingStory = {
    id: string;
    slug: string;
    elder_name: string;
    prompt_topic: string;
    language_code: string;
    created_at: string;
};

export default function PendingStoryRow({ story }: { story: PendingStory }) {
    const router = useRouter();
    const [copied, setCopied] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    async function handleCopy() {
        const url = `${window.location.origin}/s/${story.slug}`;
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    }

    async function handleDelete() {
        if (!confirm(`Delete "${story.prompt_topic}" for ${story.elder_name}?`)) {
            return;
        }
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

    return (
        <div className="bg-white rounded-2xl border border-amber-200/80 px-5 py-4 flex flex-wrap items-center justify-between gap-4">
            <div>
                <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
                    {story.elder_name} · Waiting for story
                </p>
                <p className="text-base font-semibold text-stone-900">
                    {story.prompt_topic}
                </p>
            </div>

            <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={handleCopy}
                    className="px-3.5 py-1.5 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-semibold transition"
                >
                    {copied ? "Copied!" : "Copy Link"}
                </button>

                <Link
                    href={`/s/${story.slug}`}
                    className="px-3.5 py-1.5 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold transition"
                >
                    Open →
                </Link>

                <button
                    type="button"
                    onClick={handleDelete}
                    disabled={isDeleting}
                    className="px-3 py-1.5 rounded-full text-xs font-semibold text-red-700 hover:bg-red-50 transition disabled:opacity-50"
                >
                    {isDeleting ? "..." : "Delete"}
                </button>
            </div>
        </div>
    );
}
