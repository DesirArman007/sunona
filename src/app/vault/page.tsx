import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase";
import VaultStoryCard from "@/components/VaultStoryCard";
import PendingStoryRow from "@/components/PendingStoryRow";

export const dynamic = "force-dynamic";

export default async function FamilyVaultPage() {
    const { data: stories } = await supabaseAdmin
        .from("stories")
        .select("*, story_turns(id, role, content, turn_index, audio_url)")
        .order("created_at", { ascending: false });


    const completedStories = (stories ?? []).filter(
        (s) => s.status === "completed"
    );
    const pendingStories = (stories ?? []).filter(
        (s) => s.status !== "completed"
    );

    return (
        <main className="min-h-screen px-4 py-8 sm:px-6 sm:py-12">
            <div className="mx-auto max-w-2xl space-y-10">
                <header className="space-y-4 border-b border-linen pb-6">
                    <Link href="/" className="text-sm font-semibold text-umber hover:text-ink">← Back to Home</Link>
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <h1 className="font-serif text-4xl font-medium">Family Memory Vault</h1>
                        <Link href="/" className="btn btn-primary">+ Generate Magic Link</Link>
                    </div>
                </header>

                {pendingStories.length > 0 && (
                    <section className="space-y-2">
                        <h2 className="text-sm font-semibold text-umber">Waiting for a story ({pendingStories.length})</h2>
                        <div className="divide-y divide-linen border-y border-linen">
                            {pendingStories.map((story) => (
                                <PendingStoryRow key={story.id} story={story} />
                            ))}
                        </div>
                    </section>
                )}

                <section className="space-y-6">
                    {pendingStories.length > 0 && (
                        <h2 className="text-sm font-semibold text-umber">Archived memories ({completedStories.length})</h2>
                    )}
                    {completedStories.length === 0 ? (
                        <div className="card space-y-4 p-10 text-center">
                            <p className="font-serif text-xl">No memories saved yet.</p>
                            <Link href="/" className="btn btn-primary">Start Your First Interview →</Link>
                        </div>
                    ) : (
                        <div className="space-y-8">
                            {completedStories.map((story) => (
                                <VaultStoryCard key={story.id} story={story} />
                            ))}
                        </div>
                    )}
                </section>
            </div>
        </main>
    );
}
