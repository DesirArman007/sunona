import { NextResponse } from "next/server";
import { translateArtifact, translateWithMayura } from "@/lib/sarvam";
import { sanitizeArtifact } from "@/lib/artifact";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const {
            text,
            title,
            summary,
            keyMoments,
            nextCallStarters,
            artifact,
            sourceLanguageCode,
            targetLanguageCode,
        } = body ?? {};

        if (!sourceLanguageCode || !targetLanguageCode) {
            return NextResponse.json(
                { error: "Missing source or target language code" },
                { status: 400 }
            );
        }

        const sanitizedArtifact = sanitizeArtifact(artifact);

        // Structured story translation payload
        if (
            title !== undefined ||
            summary !== undefined ||
            Array.isArray(keyMoments) ||
            Array.isArray(nextCallStarters) ||
            sanitizedArtifact !== null
        ) {
            const hasContent =
                (typeof title === "string" && title.trim().length > 0) ||
                (typeof summary === "string" && summary.trim().length > 0) ||
                (Array.isArray(keyMoments) && keyMoments.length > 0) ||
                (Array.isArray(nextCallStarters) && nextCallStarters.length > 0) ||
                sanitizedArtifact !== null;

            if (!hasContent) {
                return NextResponse.json(
                    { error: "No story text provided to translate" },
                    { status: 400 }
                );
            }

            const [
                translatedTitle,
                translatedSummary,
                translatedKeyMoments,
                translatedCallStarters,
                translatedArtifact,
            ] = await Promise.all([
                typeof title === "string" && title.trim()
                    ? translateWithMayura(title, sourceLanguageCode, targetLanguageCode)
                    : Promise.resolve(""),
                typeof summary === "string" && summary.trim()
                    ? translateWithMayura(summary, sourceLanguageCode, targetLanguageCode)
                    : Promise.resolve(""),
                Array.isArray(keyMoments) && keyMoments.length > 0
                    ? Promise.all(
                          keyMoments.map((moment: unknown) =>
                              typeof moment === "string" && moment.trim()
                                  ? translateWithMayura(
                                        moment,
                                        sourceLanguageCode,
                                        targetLanguageCode
                                    )
                                  : Promise.resolve("")
                          )
                      )
                    : Promise.resolve([]),
                Array.isArray(nextCallStarters) && nextCallStarters.length > 0
                    ? Promise.all(
                          nextCallStarters.map((starter: unknown) =>
                              typeof starter === "string" && starter.trim()
                                  ? translateWithMayura(
                                        starter,
                                        sourceLanguageCode,
                                        targetLanguageCode
                                    )
                                  : Promise.resolve("")
                          )
                      )
                    : Promise.resolve([]),
                sanitizedArtifact
                    ? translateArtifact(
                          sanitizedArtifact,
                          sourceLanguageCode,
                          targetLanguageCode
                      )
                    : Promise.resolve(null),
            ]);

            return NextResponse.json({
                title: translatedTitle,
                summary: translatedSummary,
                keyMoments: translatedKeyMoments.filter(Boolean),
                nextCallStarters: translatedCallStarters.filter(Boolean),
                artifact: translatedArtifact,
            });
        }

        // Single-text translation payload (backwards compatible)
        if (!text || typeof text !== "string" || !text.trim()) {
            return NextResponse.json(
                { error: "Missing translation fields" },
                { status: 400 }
            );
        }

        const translatedText = await translateWithMayura(
            text,
            sourceLanguageCode,
            targetLanguageCode
        );

        return NextResponse.json({ translatedText });
    } catch (err: any) {
        console.error("POST /api/translate error:", err);
        return NextResponse.json(
            { error: err?.message || "Translation failed" },
            { status: 500 }
        );
    }
}
