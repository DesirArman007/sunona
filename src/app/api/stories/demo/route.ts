import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { supabaseAdmin } from "@/lib/supabase";
import { generateInterviewerReply, speakWithBulbul } from "@/lib/sarvam";

const DEMO_RELATIONS = [
    "Mummy",
    "Papa",
    "Sister",
    "Dadi",
    "Dada",
    "Brother",
] as const;

type DemoRelation = (typeof DEMO_RELATIONS)[number];

const DEMO_TOPICS: Record<DemoRelation, string> = {
    Mummy: "Tell me about a favorite childhood memory or family recipe you love",
    Papa: "Tell me about your very first job or a proudest moment from your life",
    Sister: "What is the funniest memory we have from growing up together?",
    Dadi: "What was life like when you were young?",
    Dada: "Share a story or life lesson from your youth that you want us to remember",
    Brother: "What is your best memory of us growing up together?",
};

const DEMO_LANGUAGE_CODE = "hi-IN";

function resolveDemoRelation(value: unknown): DemoRelation {
    if (
        typeof value === "string" &&
        (DEMO_RELATIONS as readonly string[]).includes(value)
    ) {
        return value as DemoRelation;
    }
    return "Dadi";
}

export async function POST(req: Request) {
    try {
        let rawRelation: unknown;
        try {
            const body = await req.json();
            rawRelation = body?.relation;
        } catch {
            // Empty or non-JSON body defaults to Dadi
        }

        const relation = resolveDemoRelation(rawRelation);
        const promptTopic = DEMO_TOPICS[relation];
        const slug = `${relation.toLowerCase()}-${randomBytes(3).toString("hex")}`;

        const openingText = await generateInterviewerReply({
            elderName: relation,
            promptTopic,
            languageCode: DEMO_LANGUAGE_CODE,
            isOpening: true,
            history: [
                {
                    role: "user",
                    content: "Greet me warmly and ask me the opening question about the topic.",
                },
            ],
        });

        const { data: story, error } = await supabaseAdmin
            .from("stories")
            .insert({
                slug,
                user_id: null,
                elder_name: relation,
                sender_name: null,
                icebreaker_audio_url: null,
                prompt_topic: promptTopic,
                language_code: DEMO_LANGUAGE_CODE,
            })
            .select()
            .single();

        if (error) throw error;

        const [openingAudioBase64] = await Promise.all([
            speakWithBulbul(openingText, DEMO_LANGUAGE_CODE),
            supabaseAdmin.from("story_turns").insert({
                story_id: story.id,
                role: "assistant",
                content: openingText,
                turn_index: 0,
            }),
        ]);

        return NextResponse.json({
            story,
            slug,
            magicLink: `/s/${slug}`,
            openingText,
            openingAudioBase64,
        });
    } catch (err: any) {
        console.error("POST /api/stories/demo error:", err);
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}
