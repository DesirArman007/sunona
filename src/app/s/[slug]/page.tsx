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
        .select("id, slug, elder_name, sender_name, icebreaker_audio_url, prompt_topic, language_code, status, parent_story_id")
        .eq("slug", slug)
        .single();

    if (error || !story) {
        notFound();
    }

    const [{ data: turns }, parentResult] = await Promise.all([
        supabaseAdmin
            .from("story_turns")
            .select("id, role, content, turn_index")
            .eq("story_id", story.id)
            .order("turn_index", { ascending: true }),
        story.parent_story_id
            ? supabaseAdmin
                  .from("stories")
                  .select("elder_name, prompt_topic, summary_json")
                  .eq("id", story.parent_story_id)
                  .single()
            : Promise.resolve({ data: null }),
    ]);

    const parentStory = parentResult?.data
        ? {
              elderName: parentResult.data.elder_name,
              title:
                  parentResult.data.summary_json?.title ||
                  parentResult.data.prompt_topic,
          }
        : null;

    return (
        <ElderVoiceSession
            story={story}
            initialTurns={turns ?? []}
            parentStory={parentStory}
        />
    );
}
