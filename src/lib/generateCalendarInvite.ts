const FAMILY_DISPLAY_MAP: Record<string, string> = {
    brother: "Bhaiya",
    sister: "Didi",
    mom: "Mummy",
    mother: "Mummy",
    dad: "Papa",
    father: "Papa",
    dadi: "Dadi",
    dada: "Dada",
    nani: "Nani",
    nana: "Nana",
};

function getDisplayName(rawName: string): string {
    const trimmed = rawName.trim();
    return FAMILY_DISPLAY_MAP[trimmed.toLowerCase()] ?? trimmed;
}

function escapeIcsText(value: string): string {
    return value
        .replace(/\\/g, "\\\\")
        .replace(/\r?\n/g, "\\n")
        .replace(/,/g, "\\,")
        .replace(/;/g, "\\;");
}

function formatLocalIcsDate(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function formatUtcIcsDate(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

function getNextSundayAt11AM(): Date {
    const now = new Date();
    const target = new Date(now);
    const dayOfWeek = now.getDay(); // 0 = Sunday
    let daysUntilSunday = (7 - dayOfWeek) % 7;

    target.setDate(now.getDate() + daysUntilSunday);
    target.setHours(11, 0, 0, 0);

    // If today is Sunday and 11:00 AM has already passed, schedule for next Sunday
    if (target.getTime() <= now.getTime()) {
        target.setDate(target.getDate() + 7);
    }

    return target;
}

export function downloadCallInviteIcs({
    slug,
    elderName,
    storyTitle,
    starters,
    shareUrl,
}: {
    slug: string;
    elderName: string;
    storyTitle: string;
    starters: string[];
    shareUrl: string;
}): void {
    const displayName = getDisplayName(elderName);
    const start = getNextSundayAt11AM();
    const end = new Date(start.getTime() + 30 * 60 * 1000);
    const dtStamp = formatUtcIcsDate(new Date());

    const descriptionLines = [`Story: ${storyTitle}`];

    if (starters.length > 0) {
        descriptionLines.push("", "For your next call:");
        starters.forEach((s, idx) => {
            descriptionLines.push(`${idx + 1}. ${s}`);
        });
    }

    descriptionLines.push("", `Listen in the Family Vault: ${shareUrl}`);

    const summary = `Call ${displayName} — SunoNa`;
    const description = descriptionLines.join("\n");
    const uid = `sunona-${slug}-${start.getTime()}@sunona.app`;

    const icsLines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//SunoNa//Family Memory Vault//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "BEGIN:VEVENT",
        `UID:${uid}`,
        `DTSTAMP:${dtStamp}`,
        `DTSTART:${formatLocalIcsDate(start)}`,
        `DTEND:${formatLocalIcsDate(end)}`,
        `SUMMARY:${escapeIcsText(summary)}`,
        `DESCRIPTION:${escapeIcsText(description)}`,
        `URL:${shareUrl}`,
        "END:VEVENT",
        "END:VCALENDAR",
        "",
    ];

    const blob = new Blob([icsLines.join("\r\n")], {
        type: "text/calendar;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sunona-call-${slug}.ics`;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
