import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { createClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
    try {
        const supabase = await createClient();
        const {
            data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json(
                { error: "Unauthorized. Please sign in to log a call." },
                { status: 401 }
            );
        }

        const body = await req.json();
        const storyId = typeof body?.storyId === "string" && body.storyId.trim()
            ? body.storyId.trim()
            : null;
        const familyMemberName =
            typeof body?.familyMemberName === "string"
                ? body.familyMemberName.trim()
                : "";
        const notes =
            typeof body?.notes === "string" && body.notes.trim()
                ? body.notes.trim()
                : null;

        if (!familyMemberName) {
            return NextResponse.json(
                { error: "familyMemberName is required" },
                { status: 400 }
            );
        }

        const calledAt = new Date().toISOString();

        const { data: callLog, error } = await supabaseAdmin
            .from("call_logs")
            .insert({
                user_id: user.id,
                story_id: storyId,
                family_member_name: familyMemberName,
                notes,
                called_at: calledAt,
            })
            .select("id, story_id, family_member_name, notes, called_at")
            .single();

        if (error) {
            console.error("POST /api/calls insert error:", error);
            return NextResponse.json(
                { error: error.message || "Could not log call" },
                { status: 500 }
            );
        }

        return NextResponse.json({ callLog });
    } catch (err: any) {
        console.error("POST /api/calls error:", err);
        return NextResponse.json(
            { error: err?.message || "Failed to log call" },
            { status: 500 }
        );
    }
}
