import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

export async function DELETE(
    _req: Request,
    { params }: { params: Promise<{ slug: string }> }
) {
    try {
        const { slug } = await params;

        const { data: story, error: findError } = await supabaseAdmin
            .from("stories")
            .select("id")
            .eq("slug", slug)
            .single();

        if (findError || !story) {
            return NextResponse.json({ error: "Story not found" }, { status: 404 });
        }

        await supabaseAdmin.from("story_turns").delete().eq("story_id", story.id);

        const { error: deleteError } = await supabaseAdmin
            .from("stories")
            .delete()
            .eq("id", story.id);

        if (deleteError) {
            throw new Error(deleteError.message);
        }

        return NextResponse.json({ deleted: true });
    } catch (err: any) {
        console.error("DELETE /api/stories/[slug] error:", err);
        return NextResponse.json(
            { error: err.message || "Failed to delete story" },
            { status: 500 }
        );
    }
}
