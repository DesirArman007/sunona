import { NextResponse } from "next/server";
import { translateWithMayura } from "@/lib/sarvam";

export async function POST(req: Request) {
    try {
        const { text, sourceLanguageCode, targetLanguageCode } = await req.json();

        if (!text || !sourceLanguageCode || !targetLanguageCode) {
            return NextResponse.json({ error: "Missing translation fields" }, { status: 400 });
        }

        const translatedText = await translateWithMayura(
            text,
            sourceLanguageCode,
            targetLanguageCode
        );

        return NextResponse.json({ translatedText });
    } catch (err: any) {
        console.error("POST /api/translate error:", err);
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}
