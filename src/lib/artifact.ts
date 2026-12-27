export type RecipeArtifact = {
    type: "recipe";
    title: string;
    ingredients: string[];
    steps: string[];
};

export type TimelineEvent = {
    label: string;
    detail: string;
};

export type TimelineArtifact = {
    type: "timeline";
    title: string;
    events: TimelineEvent[];
};

export type WisdomArtifact = {
    type: "wisdom";
    title: string;
    quote: string;
    lessons: string[];
};

export type HeirloomArtifact =
    | RecipeArtifact
    | TimelineArtifact
    | WisdomArtifact;

function cleanStringList(value: unknown, maxItems = 12): string[] {
    if (!Array.isArray(value)) return [];
    return value
        .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
        .map((item) => item.trim())
        .slice(0, maxItems);
}

export function sanitizeArtifact(raw: unknown): HeirloomArtifact | null {
    if (!raw || typeof raw !== "object") return null;
    const obj = raw as Record<string, unknown>;
    const type = typeof obj.type === "string" ? obj.type.trim().toLowerCase() : "";
    const title = typeof obj.title === "string" ? obj.title.trim() : "";

    if (type === "recipe") {
        const ingredients = cleanStringList(obj.ingredients, 16);
        const steps = cleanStringList(obj.steps, 12);
        if (ingredients.length === 0 && steps.length === 0) return null;
        return {
            type: "recipe",
            title: title || "Family Recipe",
            ingredients,
            steps,
        };
    }

    if (type === "timeline") {
        const events = Array.isArray(obj.events)
            ? obj.events
                  .filter(
                      (ev): ev is Record<string, unknown> =>
                          Boolean(ev) && typeof ev === "object"
                  )
                  .map((ev) => ({
                      label: typeof ev.label === "string" ? ev.label.trim() : "",
                      detail: typeof ev.detail === "string" ? ev.detail.trim() : "",
                  }))
                  .filter((ev) => ev.label.length > 0 || ev.detail.length > 0)
                  .slice(0, 10)
            : [];
        if (events.length === 0) return null;
        return {
            type: "timeline",
            title: title || "Life Milestones",
            events,
        };
    }

    if (type === "wisdom") {
        const quote = typeof obj.quote === "string" ? obj.quote.trim() : "";
        const lessons = cleanStringList(obj.lessons, 8);
        if (!quote && lessons.length === 0) return null;
        return {
            type: "wisdom",
            title: title || "Family Wisdom",
            quote,
            lessons,
        };
    }

    return null;
}
