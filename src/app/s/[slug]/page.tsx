import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase";
import ElderVoiceSession from "@/components/ElderVoiceSession";

export default async function StoryMagicLinkPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;

    const { data: story, error } = await supabaseAdmin
        .from("stories")
        .select("id, slug, elder_name, sender_name, icebreaker_audio_url, prompt_topic, language_code, status")
        .eq("slug", slug)
        .single();


    if (error || !story) {
        notFound();
    }

    const { data: turns } = await supabaseAdmin
        .from("story_turns")
        .select("id, role, content, turn_index")
        .eq("story_id", story.id)
        .order("turn_index", { ascending: true });

    return <ElderVoiceSession story={story} initialTurns={turns ?? []} />;
}
