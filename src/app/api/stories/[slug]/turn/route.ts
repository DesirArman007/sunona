import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import {
    transcribeWithSaaras,
    generateInterviewerReply,
    speakWithBulbul,
} from "@/lib/sarvam";

async function uploadElderAudio(
    storyId: string,
    audioFile: File
): Promise<string | null> {
    try {
        const ext = audioFile.type.includes("mp4") ? "mp4" : "webm";
        const filePath = `${storyId}/${Date.now()}.${ext}`;
        const arrayBuffer = await audioFile.arrayBuffer();

        const { error } = await supabaseAdmin.storage
            .from("story-audio")
            .upload(filePath, Buffer.from(arrayBuffer), {
                contentType: audioFile.type || "audio/webm",
                upsert: false,
            });

        if (error) {
            console.error("Supabase Storage upload error:", error);
            return null;
        }

        const { data } = supabaseAdmin.storage
            .from("story-audio")
            .getPublicUrl(filePath);

        return data.publicUrl;
    } catch (err) {
        console.error("Audio upload failed:", err);
        return null;
    }
}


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
        // 2. Transcribe elder's voice with Saaras v4 & upload raw audio in parallel
        const [userTranscript, elderAudioUrl] = await Promise.all([
            transcribeWithSaaras(audioFile, story.language_code),
            uploadElderAudio(story.id, audioFile),
        ]);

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
                    audio_url: elderAudioUrl,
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
        const rawMessage = err?.message || "Failed to process audio";
        if (/duration|exceeds|maximum limit|30\s*second/i.test(rawMessage)) {
            return NextResponse.json(
                { error: "Recording was a bit too long—please keep each answer under 28 seconds" },
                { status: 400 }
            );
        }
        return NextResponse.json({ error: rawMessage }, { status: 500 });
    }
}
