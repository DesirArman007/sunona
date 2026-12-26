import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/server";

export async function DELETE(
    _req: Request,
    { params }: { params: Promise<{ slug: string }> }
) {
    try {
        const supabase = await createClient();
        const {
            data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
            );
        }

        const { slug } = await params;

        const { data: story, error: findError } = await supabaseAdmin
            .from("stories")
            .select("id, user_id")
            .eq("slug", slug)
            .single();

        if (findError || !story) {
            return NextResponse.json({ error: "Story not found" }, { status: 404 });
        }

        if (story.user_id !== user.id) {
            return NextResponse.json(
                { error: "Forbidden" },
                { status: 403 }
            );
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
