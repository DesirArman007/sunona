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
        let parentStoryId = "";
        let icebreakerAudio: File | null = null;

        if (contentType.includes("multipart/form-data")) {
            const formData = await req.formData();
            elderName = String(formData.get("elderName") || "").trim();
            senderName = String(formData.get("senderName") || "").trim();
            promptTopic = String(formData.get("promptTopic") || "").trim();
            languageCode = String(formData.get("languageCode") || "hi-IN").trim();
            parentStoryId = String(formData.get("parentStoryId") || "").trim();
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
            parentStoryId = String(body.parentStoryId || "").trim();
        }

        let parentContext:
            | { elderName: string; title: string; summary: string }
            | undefined;
        let resolvedParentId: string | null = null;

        if (parentStoryId) {
            const { data: parentStory, error: parentErr } = await supabaseAdmin
                .from("stories")
                .select("id, user_id, elder_name, prompt_topic, summary_json")
                .eq("id", parentStoryId)
                .single();

            if (parentErr || !parentStory) {
                return NextResponse.json(
                    { error: "Parent story not found" },
                    { status: 404 }
                );
            }

            if (parentStory.user_id !== user.id) {
                return NextResponse.json(
                    { error: "Forbidden" },
                    { status: 403 }
                );
            }

            resolvedParentId = parentStory.id;
            const parentTitle =
                parentStory.summary_json?.title || parentStory.prompt_topic;
            const parentSummary =
                parentStory.summary_json?.summary || parentStory.prompt_topic;

            parentContext = {
                elderName: parentStory.elder_name,
                title: parentTitle,
                summary: parentSummary,
            };

            if (!promptTopic) {
                promptTopic = parentTitle;
            }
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
                parentContext,
                history: [
                    {
                        role: "user",
                        content: parentContext
                            ? "Greet me warmly, briefly mention what my family member shared, and ask for my side of the story."
                            : "Greet me warmly and ask me the opening question about the topic.",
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
                ...(resolvedParentId ? { parent_story_id: resolvedParentId } : {}),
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
