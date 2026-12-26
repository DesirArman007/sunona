import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import {
    transcribeWithSaaras,
    generateInterviewerReply,
    speakWithBulbul,
} from "@/lib/sarvam";

export async function POST(
    req: Request,
    { params }: { params: Promise<{ slug: string }> }
) {
    try {
        const { slug } = await params;
        const formData = await req.formData();
        const audioFile = formData.get("audio") as File | null;

        if (!audioFile) {
            return NextResponse.json({ error: "Missing audio file" }, { status: 400 });
        }

        // 1. Fetch story & existing turns
        const { data: story, error: storyErr } = await supabaseAdmin
            .from("stories")
            .select("*")
            .eq("slug", slug)
            .single();

        if (storyErr || !story) {
            return NextResponse.json({ error: "Story not found" }, { status: 404 });
        }

        const { data: existingTurns } = await supabaseAdmin
            .from("story_turns")
            .select("role, content, turn_index")
            .eq("story_id", story.id)
            .order("turn_index", { ascending: true });

        const turns = existingTurns ?? [];

        // 2. Transcribe elder's voice with Saaras v4
        const userTranscript = await transcribeWithSaaras(audioFile, story.language_code);

        if (!userTranscript) {
            return NextResponse.json(
                { error: "Could not hear speech clearly. Please try again." },
                { status: 422 }
            );
        }

        // 3. Build conversation history & get follow-up from Sarvam 105B Conversations
        const history = [
            ...turns.map((t) => ({ role: t.role as "user" | "assistant", content: t.content })),
            { role: "user" as const, content: userTranscript },
        ];

        const assistantReply = await generateInterviewerReply({
            elderName: story.elder_name,
            promptTopic: story.prompt_topic,
            languageCode: story.language_code,
            history,
            sessionId: story.id,
        });

        // 4. Run Bulbul TTS and Supabase turn insert in parallel to cut latency
        const nextIndex = turns.length;
        const [audioBase64, dbResult] = await Promise.all([
            speakWithBulbul(assistantReply, story.language_code),
            supabaseAdmin.from("story_turns").insert([
                {
                    story_id: story.id,
                    role: "user",
                    content: userTranscript,
                    turn_index: nextIndex,
                },
                {
                    story_id: story.id,
                    role: "assistant",
                    content: assistantReply,
                    turn_index: nextIndex + 1,
                },
            ]),
        ]);

        if (dbResult.error) {
            console.error("Failed to save turns:", dbResult.error);
        }

        return NextResponse.json({
            userTranscript,
            assistantReply,
            audioBase64,
        });
    } catch (err: any) {
        console.error("POST /api/stories/[slug]/turn error:", err);
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}
