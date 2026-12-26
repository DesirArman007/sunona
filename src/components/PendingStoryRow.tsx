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
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
            <div className="min-w-0">
                <p className="text-xs text-umber">{story.elder_name} · Waiting for story</p>
                <p className="break-words font-serif text-base">{story.prompt_topic}</p>
            </div>
            <div className="flex items-center gap-1 text-sm font-semibold text-umber">
                <button type="button" onClick={handleCopy} className="min-h-11 px-2 hover:text-ink">
                    {copied ? "Copied!" : "Copy Link"}
                </button>
                <Link href={`/s/${story.slug}`} className="inline-flex min-h-11 items-center px-2 hover:text-ink">
                    Open
                </Link>
                <button type="button" onClick={handleDelete} disabled={isDeleting} className="min-h-11 px-2 hover:text-red-700 disabled:opacity-50">
                    {isDeleting ? "..." : "Delete"}
                </button>
            </div>
        </div>
    );
}
