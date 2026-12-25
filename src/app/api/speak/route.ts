import { NextResponse } from "next/server";
import { speakWithBulbul } from "@/lib/sarvam";

export async function POST(req: Request) {
    try {
        const { text, languageCode = "hi-IN" } = await req.json();

        if (!text) {
            return NextResponse.json({ error: "text is required" }, { status: 400 });
        }

        const audioBase64 = await speakWithBulbul(text, languageCode);
        return NextResponse.json({ audioBase64 });
    } catch (err: any) {
        console.error("POST /api/speak error:", err);
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}
