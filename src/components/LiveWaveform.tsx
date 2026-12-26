"use client";

import { useEffect, useRef } from "react";

const BAR_COUNT = 9;
const MIN_BAR_HEIGHT = 6;
const MAX_BAR_HEIGHT = 30;
const BAR_WEIGHTS = [0.45, 0.7, 0.9, 1.0, 1.0, 1.0, 0.9, 0.7, 0.45];

type LiveWaveformProps = {
    stream: MediaStream | null;
    isRecording: boolean;
};

export default function LiveWaveform({ stream, isRecording }: LiveWaveformProps) {
    const barRefs = useRef<(HTMLSpanElement | null)[]>([]);
    const currentHeightsRef = useRef<number[]>(Array(BAR_COUNT).fill(MIN_BAR_HEIGHT));

    useEffect(() => {
        const resetBars = () => {
            for (let i = 0; i < BAR_COUNT; i++) {
                currentHeightsRef.current[i] = MIN_BAR_HEIGHT;
                const el = barRefs.current[i];
                if (el) el.style.height = `${MIN_BAR_HEIGHT}px`;
            }
        };

        if (!isRecording || !stream) {
            resetBars();
            return;
        }

        const AudioCtx =
            typeof window !== "undefined"
                ? window.AudioContext ||
                  (window as unknown as { webkitAudioContext?: typeof AudioContext })
                      .webkitAudioContext
                : undefined;

        if (!AudioCtx) return;

        let audioContext: AudioContext | null = null;
        let source: MediaStreamAudioSourceNode | null = null;
        let rafId: number | null = null;
        let cancelled = false;

        try {
            audioContext = new AudioCtx();
            const analyser = audioContext.createAnalyser();
            analyser.fftSize = 64;
            analyser.smoothingTimeConstant = 0.75;

            source = audioContext.createMediaStreamSource(stream);
            source.connect(analyser);

            const dataArray = new Uint8Array(analyser.frequencyBinCount);

            if (audioContext.state === "suspended") {
                audioContext.resume().catch(() => {});
            }

            const tick = () => {
                if (cancelled) return;
                analyser.getByteFrequencyData(dataArray);

                // Focus on lower/mid frequency bins where human voice energy lives
                for (let i = 0; i < BAR_COUNT; i++) {
                    const binIndex = Math.min(dataArray.length - 1, i + 1);
                    const normalized = dataArray[binIndex] / 255;
                    const weighted = Math.min(1, normalized * 1.35 * BAR_WEIGHTS[i]);
                    const target =
                        MIN_BAR_HEIGHT + weighted * (MAX_BAR_HEIGHT - MIN_BAR_HEIGHT);

                    const prev = currentHeightsRef.current[i];
                    const next = prev + (target - prev) * 0.35;
                    currentHeightsRef.current[i] = next;

                    const el = barRefs.current[i];
                    if (el) {
                        el.style.height = `${next.toFixed(1)}px`;
                    }
                }

                rafId = requestAnimationFrame(tick);
            };

            rafId = requestAnimationFrame(tick);
        } catch {
            // Gracefully fall back if AudioContext fails (e.g., restricted browser policy)
        }

        return () => {
            cancelled = true;
            if (rafId !== null) cancelAnimationFrame(rafId);
            try {
                source?.disconnect();
            } catch {
                // ignore disconnect errors
            }
            if (audioContext && audioContext.state !== "closed") {
                audioContext.close().catch(() => {});
            }
            resetBars();
        };
    }, [stream, isRecording]);

    return (
        <div
            aria-hidden="true"
            className={`flex h-8 items-center justify-center gap-1.5 transition-opacity duration-200 ${
                isRecording ? "opacity-100" : "opacity-0"
            }`}
        >
            {Array.from({ length: BAR_COUNT }).map((_, i) => (
                <span
                    key={i}
                    ref={(el) => {
                        barRefs.current[i] = el;
                    }}
                    className="w-1.5 rounded-full bg-[#9A4A17]"
                    style={{ height: `${MIN_BAR_HEIGHT}px` }}
                />
            ))}
        </div>
    );
}
