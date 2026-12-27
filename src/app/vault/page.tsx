import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/server";
import AuthButton from "@/components/AuthButton";
import FamilyVaultContent from "@/components/FamilyVaultContent";
import type { CallLogRecord } from "@/components/CallCompanionModal";

export const dynamic = "force-dynamic";

export default async function FamilyVaultPage() {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return (
            <main className="min-h-screen px-4 pb-16 sm:px-6">
                <nav className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 border-b border-linen py-4">
                    <Link href="/" className="font-serif text-2xl font-semibold">
                        SunoNa
                    </Link>
                </nav>

                <div className="mx-auto max-w-xl pt-16">
                    <div className="card space-y-5 p-8 text-center sm:p-10">
                        <h1 className="font-serif text-3xl font-medium">
                            Your Family Memory Vault
                        </h1>
                        <p className="leading-relaxed text-umber">
                            Sign in with Google to view your family&apos;s saved memories and manage your interview links.
                        </p>
                        <div className="flex justify-center pt-2">
                            <AuthButton next="/vault" />
                        </div>
                    </div>
                </div>
            </main>
        );
    }

    const [{ data: stories }, callLogsResult] = await Promise.all([
        supabaseAdmin
            .from("stories")
            .select("*, story_turns(id, role, content, turn_index, audio_url)")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false }),
        supabaseAdmin
            .from("call_logs")
            .select("id, story_id, family_member_name, notes, called_at")
            .eq("user_id", user.id)
            .order("called_at", { ascending: false }),
    ]);

    if (callLogsResult.error) {
        console.warn("Could not load call_logs:", callLogsResult.error.message);
    }

    const initialCallLogs: CallLogRecord[] = callLogsResult.error
        ? []
        : (callLogsResult.data ?? []);

    return (
        <main className="min-h-screen px-4 pb-16 sm:px-6">
            <nav className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 border-b border-linen py-4">
                <Link href="/" className="font-serif text-2xl font-semibold">
                    SunoNa
                </Link>
                <AuthButton next="/vault" />
            </nav>

            <div className="mx-auto max-w-2xl space-y-10 pt-8 sm:pt-12">
                <header className="space-y-4 border-b border-linen pb-6">
                    <Link href="/" className="text-sm font-semibold text-umber hover:text-ink">← Back to Home</Link>
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <h1 className="font-serif text-4xl font-medium">Family Memory Vault</h1>
                        <Link href="/" className="btn btn-primary">+ Generate Magic Link</Link>
                    </div>
                </header>

                <FamilyVaultContent
                    stories={stories ?? []}
                    initialCallLogs={initialCallLogs}
                />
            </div>
        </main>
    );
}
