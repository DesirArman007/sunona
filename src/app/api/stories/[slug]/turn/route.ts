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
        });

        // 4. Synthesize AI interviewer's voice with Bulbul
        const audioBase64 = await speakWithBulbul(assistantReply, story.language_code);

        // 5. Persist both turns in Supabase
        const nextIndex = turns.length;
        await supabaseAdmin.from("story_turns").insert([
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
        ]);

        return NextResponse.json({
            userTranscript,
            assistantReply,
            audioBase64, // Play directly via: new Audio(`data:audio/wav;base64,${audioBase64}`).play()
        });
    } catch (err: any) {
        console.error("POST /api/stories/[slug]/turn error:", err);
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}
