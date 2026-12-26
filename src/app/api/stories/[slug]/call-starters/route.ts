import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/server";
import { generateNextCallStarters, translateWithMayura } from "@/lib/sarvam";

export async function POST(
    _req: Request,
    { params }: { params: Promise<{ slug: string }> }
) {
    try {
        const supabase = await createClient();
        const {
            data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { slug } = await params;

        const { data: story, error: storyErr } = await supabaseAdmin
            .from("stories")
            .select("*")
            .eq("slug", slug)
            .single();

        if (storyErr || !story) {
            return NextResponse.json({ error: "Story not found" }, { status: 404 });
        }

        if (story.user_id !== user.id) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        const { data: turns } = await supabaseAdmin
            .from("story_turns")
            .select("role, content, turn_index")
            .eq("story_id", story.id)
            .order("turn_index", { ascending: true });

        const transcript = (turns ?? [])
            .map((t) => `${t.role === "user" ? story.elder_name : "Interviewer"}: ${t.content}`)
            .join("\n");

        const contextText =
            transcript || story.summary_json?.summary || story.prompt_topic;

        const nextCallStarters = await generateNextCallStarters({
            elderName: story.elder_name,
            promptTopic: story.prompt_topic,
            languageCode: story.language_code,
            contextText,
        });

        const englishNextCallStarters =
            story.language_code === "en-IN"
                ? nextCallStarters
                : await Promise.all(
                      nextCallStarters.map((starter) =>
                          translateWithMayura(starter, story.language_code, "en-IN")
                      )
                  );

        const updatedSummaryJson = {
            ...(story.summary_json ?? {}),
            nextCallStarters,
            englishNextCallStarters,
        };

        let { error: updateErr } = await supabaseAdmin
            .from("stories")
            .update({
                summary_json: updatedSummaryJson,
                next_call_starters: nextCallStarters,
            })
            .eq("id", story.id);

        if (updateErr && /next_call_starters/i.test(updateErr.message)) {
            const fallbackResult = await supabaseAdmin
                .from("stories")
                .update({
                    summary_json: updatedSummaryJson,
                })
                .eq("id", story.id);
            updateErr = fallbackResult.error;
        }

        if (updateErr) {
            throw new Error(updateErr.message);
        }

        return NextResponse.json({
            nextCallStarters,
            englishNextCallStarters,
        });
    } catch (err: any) {
        console.error("POST /api/stories/[slug]/call-starters error:", err);
        return NextResponse.json(
            { error: err?.message || "Failed to generate call starters" },
            { status: 500 }
        );
    }
}
