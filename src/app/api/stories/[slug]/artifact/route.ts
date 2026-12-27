import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/server";
import { generateArtifact, translateArtifact } from "@/lib/sarvam";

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

        const artifact = await generateArtifact({
            elderName: story.elder_name,
            promptTopic: story.prompt_topic,
            languageCode: story.language_code,
            contextText,
        });

        const englishArtifact =
            artifact && story.language_code !== "en-IN"
                ? await translateArtifact(artifact, story.language_code, "en-IN")
                : artifact;

        const updatedSummaryJson = {
            ...(story.summary_json ?? {}),
            artifact,
            englishArtifact,
        };

        const { error: updateErr } = await supabaseAdmin
            .from("stories")
            .update({ summary_json: updatedSummaryJson })
            .eq("id", story.id);

        if (updateErr) {
            throw new Error(updateErr.message);
        }

        return NextResponse.json({
            artifact,
            englishArtifact,
        });
    } catch (err: any) {
        console.error("POST /api/stories/[slug]/artifact error:", err);
        return NextResponse.json(
            { error: err?.message || "Failed to extract heirloom artifact" },
            { status: 500 }
        );
    }
}
