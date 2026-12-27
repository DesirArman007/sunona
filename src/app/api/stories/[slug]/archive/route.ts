import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { summarizeStory, translateArtifact, translateWithMayura } from "@/lib/sarvam";

export async function POST(
    _req: Request,
    { params }: { params: Promise<{ slug: string }> }
) {
    try {
        const { slug } = await params;

        const { data: story, error: storyErr } = await supabaseAdmin
            .from("stories")
            .select("*")
            .eq("slug", slug)
            .single();

        if (storyErr || !story) {
            return NextResponse.json({ error: "Story not found" }, { status: 404 });
        }

        const { data: turns } = await supabaseAdmin
            .from("story_turns")
            .select("role, content, turn_index")
            .eq("story_id", story.id)
            .order("turn_index", { ascending: true });

        if (!turns || turns.length < 2) {
            return NextResponse.json(
                { error: "Record at least one reply before saving to the Family Vault." },
                { status: 400 }
            );
        }

        // 1. Generate structured native-language memory card with Sarvam 105B
        const nativeCard = await summarizeStory({
            elderName: story.elder_name,
            promptTopic: story.prompt_topic,
            languageCode: story.language_code,
            turns,
        });

        // 2. Translate title, summary, next call starters & artifact into English in parallel with Mayura
        const [
            englishTitle,
            englishSummary,
            englishNextCallStarters,
            englishArtifact,
        ] = await Promise.all([
            translateWithMayura(nativeCard.title, story.language_code, "en-IN"),
            translateWithMayura(nativeCard.summary, story.language_code, "en-IN"),
            Promise.all(
                nativeCard.nextCallStarters.map((starter) =>
                    translateWithMayura(starter, story.language_code, "en-IN")
                )
            ),
            nativeCard.artifact
                ? translateArtifact(nativeCard.artifact, story.language_code, "en-IN")
                : Promise.resolve(null),
        ]);

        const summaryJson = {
            ...nativeCard,
            englishTitle,
            englishSummary,
            englishNextCallStarters,
            englishArtifact,
        };

        // 3. Save to Supabase and mark story as completed
        let { error: updateErr } = await supabaseAdmin
            .from("stories")
            .update({
                status: "completed",
                summary_json: summaryJson,
                next_call_starters: nativeCard.nextCallStarters,
            })
            .eq("id", story.id);

        // Graceful fallback if the optional `next_call_starters` column hasn't been added yet
        if (updateErr && /next_call_starters/i.test(updateErr.message)) {
            console.warn(
                "stories.next_call_starters column missing; storing starters inside summary_json instead."
            );
            const fallbackResult = await supabaseAdmin
                .from("stories")
                .update({
                    status: "completed",
                    summary_json: summaryJson,
                })
                .eq("id", story.id);
            updateErr = fallbackResult.error;
        }

        if (updateErr) {
            throw new Error(updateErr.message);
        }

        return NextResponse.json({
            summary: summaryJson,
            nextCallStarters: nativeCard.nextCallStarters,
        });
    } catch (err: any) {
        console.error("POST /api/stories/[slug]/archive error:", err);
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}
