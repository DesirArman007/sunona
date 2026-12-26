import QRCode from "qrcode";

export type PostcardInput = {
    slug: string;
    elderName: string;
    title: string;
    summary: string;
    createdAt: string;
    shareUrl: string;
};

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

function wrapText(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number,
    maxLines: number
): string[] {
    const normalized = text.replace(/\s+/g, " ").trim();
    if (!normalized) return [];

    const words = normalized.split(" ");
    const lines: string[] = [];
    let currentLine = "";

    for (let i = 0; i < words.length; i++) {
        const word = words[i];
        const testLine = currentLine ? `${currentLine} ${word}` : word;
        if (ctx.measureText(testLine).width > maxWidth && currentLine) {
            lines.push(currentLine);
            currentLine = word;
            if (lines.length === maxLines - 1) {
                const remaining = [currentLine, ...words.slice(i + 1)].join(" ");
                let truncated = remaining;
                if (ctx.measureText(truncated).width > maxWidth) {
                    while (
                        truncated.length > 0 &&
                        ctx.measureText(`${truncated}…`).width > maxWidth
                    ) {
                        truncated = truncated.slice(0, -1).trimEnd();
                    }
                    truncated = `${truncated}…`;
                }
                lines.push(truncated);
                return lines;
            }
        } else {
            currentLine = testLine;
        }
    }

    if (currentLine) {
        lines.push(currentLine);
    }

    return lines;
}

function loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = (err) => reject(err);
        img.src = src;
    });
}

function drawRoundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}

export async function downloadMemoryPostcard(input: PostcardInput): Promise<void> {
    if (typeof document !== "undefined" && document.fonts?.ready) {
        try {
            await document.fonts.ready;
        } catch {
            // Continue with system fallback fonts if font loading fails
        }
    }

    const WIDTH = 1080;
    const HEIGHT = 1350;
    const PADDING = 84;
    const CONTENT_WIDTH = WIDTH - PADDING * 2;

    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not create canvas context");

    // 1. Background: warm cream
    ctx.fillStyle = "#FAF6F0";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Subtle inner border
    ctx.strokeStyle = "#E6DDD0";
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, 36, 36, WIDTH - 72, HEIGHT - 72, 24);
    ctx.stroke();

    // Terracotta/amber accent bar at top
    ctx.fillStyle = "#9A4A17";
    ctx.fillRect(36, 36, WIDTH - 72, 16);

    const serifFont = `"Newsreader", "Noto Serif Devanagari", "Nirmala UI", "Kohinoor Devanagari", Georgia, serif`;
    const sansFont = `"Plus Jakarta Sans", "Noto Sans Devanagari", "Nirmala UI", system-ui, -apple-system, sans-serif`;

    // 2. Header: brand + formatted date
    const formattedDate = new Date(input.createdAt).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });

    ctx.fillStyle = "#6B5E54";
    ctx.font = `600 22px ${sansFont}`;
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillText("SUNONA  •  FAMILY MEMORY", PADDING, 108);

    ctx.textAlign = "right";
    ctx.font = `500 22px ${sansFont}`;
    ctx.fillText(formattedDate, WIDTH - PADDING, 108);

    // Hairline divider beneath header
    ctx.strokeStyle = "#E6DDD0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(PADDING, 158);
    ctx.lineTo(WIDTH - PADDING, 158);
    ctx.stroke();

    // 3. Family member label
    const displayName = getDisplayName(input.elderName);
    ctx.textAlign = "left";
    ctx.fillStyle = "#9A4A17";
    ctx.font = `600 28px ${sansFont}`;
    ctx.fillText(`In ${displayName}'s voice`, PADDING, 224);

    // 4. Story title (large serif/bold with multi-line wrapping)
    let cursorY = 286;
    ctx.fillStyle = "#1F1A17";
    ctx.font = `600 58px ${serifFont}`;
    const titleLines = wrapText(ctx, input.title || "A Family Memory", CONTENT_WIDTH, 3);
    const titleLineHeight = 80;
    for (const line of titleLines) {
        ctx.fillText(line, PADDING, cursorY);
        cursorY += titleLineHeight;
    }

    // 5. Short excerpt / summary quote (max 4 lines)
    cursorY += 42;
    ctx.fillStyle = "#4A4038";
    ctx.font = `400 32px ${serifFont}`;
    const quoteText = input.summary.trim() ? `“${input.summary.trim()}”` : "";
    const summaryLines = wrapText(ctx, quoteText, CONTENT_WIDTH, 4);
    const summaryLineHeight = 52;
    for (const line of summaryLines) {
        ctx.fillText(line, PADDING, cursorY);
        cursorY += summaryLineHeight;
    }

    // 6. Minimal decorative static audio waveform graphic
    const waveformY = Math.max(cursorY + 72, 760);
    const barHeights = [
        16, 28, 42, 24, 58, 76, 48, 92, 66, 38,
        84, 108, 72, 52, 96, 62, 34, 78, 54, 90,
        46, 68, 30, 56, 40, 26, 44, 60, 32, 20,
    ];
    const barWidth = 10;
    const barGap = 14;
    const totalWaveWidth = barHeights.length * barWidth + (barHeights.length - 1) * barGap;
    const waveStartX = PADDING + (CONTENT_WIDTH - totalWaveWidth) / 2;

    for (let i = 0; i < barHeights.length; i++) {
        const h = barHeights[i];
        const x = waveStartX + i * (barWidth + barGap);
        const y = waveformY - h / 2;
        ctx.fillStyle = i % 3 === 0 ? "#9A4A17" : "#C9A587";
        drawRoundedRect(ctx, x, y, barWidth, h, 5);
        ctx.fill();
    }

    // 7. Footer divider
    const footerTop = 1020;
    ctx.strokeStyle = "#E6DDD0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(PADDING, footerTop);
    ctx.lineTo(WIDTH - PADDING, footerTop);
    ctx.stroke();

    // Footer left: CTA + short URL
    ctx.textAlign = "left";
    ctx.fillStyle = "#1F1A17";
    ctx.font = `600 30px ${sansFont}`;
    ctx.fillText("Scan to listen in their voice", PADDING, footerTop + 72);

    const shortUrl = input.shareUrl.replace(/^https?:\/\//, "");
    ctx.fillStyle = "#6B5E54";
    ctx.font = `400 22px ${sansFont}`;
    const urlLines = wrapText(ctx, shortUrl, CONTENT_WIDTH - 250, 2);
    let urlY = footerTop + 122;
    for (const line of urlLines) {
        ctx.fillText(line, PADDING, urlY);
        urlY += 32;
    }

    // Footer right: crisp QR code
    const qrSize = 210;
    const qrDataUrl = await QRCode.toDataURL(input.shareUrl, {
        margin: 1,
        width: 220,
        color: {
            dark: "#2C241E",
            light: "#FAF6F0",
        },
    });
    const qrImage = await loadImage(qrDataUrl);
    const qrX = WIDTH - PADDING - qrSize;
    const qrY = footerTop + 36;
    ctx.drawImage(qrImage, qrX, qrY, qrSize, qrSize);

    // 8. Export canvas as PNG and trigger browser download
    const dataUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `sunona-${input.slug}.png`;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
}
