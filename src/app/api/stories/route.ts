import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { supabaseAdmin } from "@/lib/supabase";
import { generateInterviewerReply, speakWithBulbul } from "@/lib/sarvam";

export async function POST(req: Request) {
    try {
        const { elderName, promptTopic, languageCode = "hi-IN" } = await req.json();

        if (!elderName || !promptTopic) {
            return NextResponse.json(
                { error: "elderName and promptTopic are required" },
                { status: 400 }
            );
        }

        const slug = `${elderName.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 10)}-${randomBytes(3).toString("hex")}`;

        const { data: story, error } = await supabaseAdmin
            .from("stories")
            .insert({
                slug,
                elder_name: elderName,
                prompt_topic: promptTopic,
                language_code: languageCode,
            })
            .select()
            .single();

        if (error) throw error;

        // Generate the warm opening greeting
        const openingText = await generateInterviewerReply({
            elderName,
            promptTopic,
            languageCode,
            history: [
                {
                    role: "user",
                    content: "Greet me warmly and ask me the opening question about the topic.",
                },
            ],
        });

        const openingAudioBase64 = await speakWithBulbul(openingText, languageCode);

        await supabaseAdmin.from("story_turns").insert({
            story_id: story.id,
            role: "assistant",
            content: openingText,
            turn_index: 0,
        });

        return NextResponse.json({
            story,
            magicLink: `/s/${slug}`,
            openingText,
            openingAudioBase64,
        });
    } catch (err: any) {
        console.error("POST /api/stories error:", err);
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}
