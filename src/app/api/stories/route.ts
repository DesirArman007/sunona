import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { supabaseAdmin } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/server";
import { generateInterviewerReply, speakWithBulbul } from "@/lib/sarvam";

async function uploadIcebreakerAudio(
    slug: string,
    audioFile: File | null
): Promise<string | null> {
    if (!audioFile || audioFile.size === 0) return null;

    try {
        const ext = audioFile.type.includes("mp4") ? "mp4" : "webm";
        const filePath = `icebreakers/${slug}-${Date.now()}.${ext}`;
        const arrayBuffer = await audioFile.arrayBuffer();

        const { error } = await supabaseAdmin.storage
            .from("story-audio")
            .upload(filePath, Buffer.from(arrayBuffer), {
                contentType: audioFile.type || "audio/webm",
                upsert: false,
            });

        if (error) {
            console.error("Icebreaker audio upload error:", error);
            return null;
        }

        const { data } = supabaseAdmin.storage
            .from("story-audio")
            .getPublicUrl(filePath);

        return data.publicUrl;
    } catch (err) {
        console.error("Icebreaker upload failed:", err);
        return null;
    }
}

export async function POST(req: Request) {
    try {
        const supabase = await createClient();
        const {
            data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json(
                { error: "Unauthorized. Please sign in with Google to create a story link." },
                { status: 401 }
            );
        }

        const contentType = req.headers.get("content-type") || "";
        let elderName = "";
        let senderName = "";
        let promptTopic = "";
        let languageCode = "hi-IN";
        let icebreakerAudio: File | null = null;

        if (contentType.includes("multipart/form-data")) {
            const formData = await req.formData();
            elderName = String(formData.get("elderName") || "").trim();
            senderName = String(formData.get("senderName") || "").trim();
            promptTopic = String(formData.get("promptTopic") || "").trim();
            languageCode = String(formData.get("languageCode") || "hi-IN").trim();
            const file = formData.get("icebreakerAudio");
            if (file instanceof File && file.size > 0) {
                icebreakerAudio = file;
            }
        } else {
            const body = await req.json();
            elderName = String(body.elderName || "").trim();
            senderName = String(body.senderName || "").trim();
            promptTopic = String(body.promptTopic || "").trim();
            languageCode = String(body.languageCode || "hi-IN").trim();
        }

        if (!elderName || !promptTopic) {
            return NextResponse.json(
                { error: "elderName and promptTopic are required" },
                { status: 400 }
            );
        }

        const slug = `${elderName.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 10)}-${randomBytes(3).toString("hex")}`;

        // Upload optional voice icebreaker & generate opening question in parallel
        const [icebreakerAudioUrl, openingText] = await Promise.all([
            uploadIcebreakerAudio(slug, icebreakerAudio),
            generateInterviewerReply({
                elderName,
                promptTopic,
                languageCode,
                isOpening: true,
                history: [
                    {
                        role: "user",
                        content: "Greet me warmly and ask me the opening question about the topic.",
                    },
                ],
            }),
        ]);

        const { data: story, error } = await supabaseAdmin
            .from("stories")
            .insert({
                slug,
                user_id: user.id,
                elder_name: elderName,
                sender_name: senderName || null,
                icebreaker_audio_url: icebreakerAudioUrl,
                prompt_topic: promptTopic,
                language_code: languageCode,
            })
            .select()
            .single();

        if (error) throw error;

        const [openingAudioBase64] = await Promise.all([
            speakWithBulbul(openingText, languageCode),
            supabaseAdmin.from("story_turns").insert({
                story_id: story.id,
                role: "assistant",
                content: openingText,
                turn_index: 0,
            }),
        ]);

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
