import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/server";
import VaultStoryCard from "@/components/VaultStoryCard";

export const dynamic = "force-dynamic";

export default async function SingleStoryPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;

    const supabase = await createClient();
    const [{ data: story, error }, { data: authData }] = await Promise.all([
        supabaseAdmin
            .from("stories")
            .select("*, story_turns(id, role, content, turn_index, audio_url)")
            .eq("slug", slug)
            .single(),
        supabase.auth.getUser(),
    ]);

    if (error || !story) {
        notFound();
    }

    const { data: childStories } = await supabaseAdmin
        .from("stories")
        .select("*, story_turns(id, role, content, turn_index, audio_url)")
        .eq("parent_story_id", story.id)
        .eq("status", "completed")
        .order("created_at", { ascending: true });

    const canDelete = Boolean(
        authData.user && story.user_id && authData.user.id === story.user_id
    );

    return (
        <main className="min-h-screen px-4 pb-16 sm:px-6">
            <nav className="mx-auto flex max-w-3xl items-center justify-between border-b border-linen py-4">
                <Link href="/" className="font-serif text-2xl font-semibold">
                    SunoNa
                </Link>
                <div className="flex items-center gap-2">
                    <Link href="/vault" className="btn btn-secondary text-sm">
                        ← All Memories
                    </Link>
                    <Link href="/" className="btn btn-primary text-sm">
                        + Ask a Story
                    </Link>
                </div>
            </nav>

            <div className="mx-auto max-w-3xl pt-8">
                <VaultStoryCard
                    story={story}
                    perspectives={childStories ?? []}
                    canDelete={canDelete}
                />
            </div>
        </main>
    );
}
