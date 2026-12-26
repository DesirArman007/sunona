import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase";
import VaultStoryCard from "@/components/VaultStoryCard";
import PendingStoryRow from "@/components/PendingStoryRow";

export const dynamic = "force-dynamic";

export default async function FamilyVaultPage() {
    const { data: stories } = await supabaseAdmin
        .from("stories")
        .select("*")
        .order("created_at", { ascending: false });

    const completedStories = (stories ?? []).filter(
        (s) => s.status === "completed"
    );
    const pendingStories = (stories ?? []).filter(
        (s) => s.status !== "completed"
    );

    return (
        <main className="min-h-screen bg-amber-50/70 text-stone-900 px-5 py-10">
            <div className="max-w-3xl mx-auto space-y-8">
                <header className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <Link
                            href="/"
                            className="inline-flex items-center gap-1 text-sm font-semibold text-amber-800 hover:text-amber-950 mb-1"
                        >
                            ← Back to Home
                        </Link>
                        <h1 className="text-3xl sm:text-4xl font-bold text-stone-900">
                            Family Memory Vault
                        </h1>
                    </div>

                    <Link
                        href="/"
                        className="px-5 py-2.5 rounded-full bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm shadow-sm transition"
                    >
                        + Generate Magic Link
                    </Link>
                </header>

                {pendingStories.length > 0 && (
                    <section className="space-y-3">
                        <h2 className="text-xs font-bold uppercase tracking-widest text-stone-500">
                            In-Progress Magic Links ({pendingStories.length})
                        </h2>
                        <div className="space-y-2.5">
                            {pendingStories.map((story) => (
                                <PendingStoryRow key={story.id} story={story} />
                            ))}
                        </div>
                    </section>
                )}

                <section className="space-y-4">
                    {pendingStories.length > 0 && (
                        <h2 className="text-xs font-bold uppercase tracking-widest text-stone-500">
                            Archived Memories ({completedStories.length})
                        </h2>
                    )}

                    {completedStories.length === 0 ? (
                        <div className="bg-white rounded-3xl border border-amber-200 p-10 text-center space-y-4">
                            <p className="text-lg font-medium text-stone-700">
                                No completed stories saved to the vault yet.
                            </p>
                            <Link
                                href="/"
                                className="inline-block px-6 py-3 rounded-full bg-amber-600 hover:bg-amber-700 text-white font-semibold transition"
                            >
                                Start Your First Interview →
                            </Link>
                        </div>
                    ) : (
                        <div className="space-y-6">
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
