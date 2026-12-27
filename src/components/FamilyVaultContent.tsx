"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import VaultStoryCard from "@/components/VaultStoryCard";
import PendingStoryRow from "@/components/PendingStoryRow";
import type { CallLogRecord } from "@/components/CallCompanionModal";
import type { HeirloomArtifact } from "@/lib/artifact";

type SummaryJson = {
    title: string;
    summary: string;
    keyMoments?: string[];
    englishTitle?: string;
    englishSummary?: string;
    nextCallStarters?: string[];
    englishNextCallStarters?: string[];
    artifact?: HeirloomArtifact | null;
    englishArtifact?: HeirloomArtifact | null;
    followUpQuestion?: string;
    followUpPrompt?: string;
};

type StoryTurn = {
    id: string;
    role: string;
    content: string;
    turn_index: number;
    audio_url?: string | null;
};

export type VaultStoryRecord = {
    id: string;
    slug: string;
    elder_name: string;
    sender_name?: string | null;
    icebreaker_audio_url?: string | null;
    prompt_topic: string;
    language_code: string;
    status: string;
    created_at: string;
    summary_json: SummaryJson | null;
    next_call_starters?: string[] | null;
    parent_story_id?: string | null;
    story_turns?: StoryTurn[];
};

const RELATION_DISPLAY_MAP: Record<string, string> = {
    dadi: "Dadi",
    dada: "Dada",
    nani: "Nani",
    nana: "Nana",
    mummy: "Mummy",
    mom: "Mummy",
    mother: "Mummy",
    papa: "Papa",
    dad: "Papa",
    father: "Papa",
    sister: "Didi",
    didi: "Didi",
    brother: "Bhaiya",
    bhaiya: "Bhaiya",
};

function normalizeMember(rawName: string): { key: string; displayName: string } {
    const cleaned = rawName.trim().replace(/\s+/g, " ");
    const lower = cleaned.toLowerCase();
    const mapped = RELATION_DISPLAY_MAP[lower];
    if (mapped) {
        return { key: mapped.toLowerCase(), displayName: mapped };
    }
    return { key: lower, displayName: cleaned || "Family" };
}

function formatRelativeTime(isoDate: string): string {
    const now = Date.now();
    const then = new Date(isoDate).getTime();
    const diffMs = Math.max(0, now - then);
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 14) return "Last week";
    const diffWeeks = Math.floor(diffDays / 7);
    if (diffWeeks < 5) return `${diffWeeks} weeks ago`;
    const diffMonths = Math.floor(diffDays / 30);
    if (diffMonths <= 1) return "Last month";
    if (diffMonths < 12) return `${diffMonths} months ago`;
    const diffYears = Math.floor(diffDays / 365);
    return diffYears <= 1 ? "Last year" : `${diffYears} years ago`;
}

function formatCalledBadge(isoDate: string): string {
    const now = Date.now();
    const then = new Date(isoDate).getTime();
    const diffMs = Math.max(0, now - then);
    const diffMinutes = Math.floor(diffMs / (1000 * 60));

    if (diffMinutes < 1) return "Called just now";
    if (diffMinutes < 60) return `Last called ${diffMinutes}m ago`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return "Called today";
    return `Last called ${formatRelativeTime(isoDate).toLowerCase()}`;
}

type MemberStats = {
    key: string;
    displayName: string;
    completedCount: number;
    pendingCount: number;
    totalCount: number;
    latestStoryAt: string;
    latestCallAt: string | null;
    lastHeardAt: string;
};

export default function FamilyVaultContent({
    stories: initialStories,
    initialCallLogs = [],
}: {
    stories: VaultStoryRecord[];
    initialCallLogs?: CallLogRecord[];
}) {
    const [stories, setStories] = useState<VaultStoryRecord[]>(initialStories);
    const [selectedMemberKey, setSelectedMemberKey] = useState<string>("all");
    const [callLogs, setCallLogs] = useState<CallLogRecord[]>(initialCallLogs);

    function handleCallLogged(newLog: CallLogRecord) {
        setCallLogs((prev) => [newLog, ...prev]);
    }

    function handlePerspectiveCreated(newStory: any) {
        if (!newStory?.id) return;
        setStories((prev) => [newStory as VaultStoryRecord, ...prev]);
    }

    const { members, storiesThisWeek } = useMemo(() => {
        const map = new Map<string, MemberStats>();
        const weekAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
        let weekCount = 0;

        for (const story of stories) {
            const { key, displayName } = normalizeMember(story.elder_name);
            const isCompleted = story.status === "completed";
            const createdMs = new Date(story.created_at).getTime();

            if (createdMs >= weekAgoMs) {
                weekCount += 1;
            }

            const existing = map.get(key);
            if (!existing) {
                map.set(key, {
                    key,
                    displayName,
                    completedCount: isCompleted ? 1 : 0,
                    pendingCount: isCompleted ? 0 : 1,
                    totalCount: 1,
                    latestStoryAt: story.created_at,
                    latestCallAt: null,
                    lastHeardAt: story.created_at,
                });
            } else {
                existing.totalCount += 1;
                if (isCompleted) {
                    existing.completedCount += 1;
                } else {
                    existing.pendingCount += 1;
                }
                if (createdMs > new Date(existing.latestStoryAt).getTime()) {
                    existing.latestStoryAt = story.created_at;
                }
                if (createdMs > new Date(existing.lastHeardAt).getTime()) {
                    existing.lastHeardAt = story.created_at;
                }
            }
        }

        // Fold logged calls into each family member's Last heard timestamp
        for (const log of callLogs) {
            const { key } = normalizeMember(log.family_member_name);
            const member = map.get(key);
            if (!member) continue;

            const calledMs = new Date(log.called_at).getTime();
            if (
                !member.latestCallAt ||
                calledMs > new Date(member.latestCallAt).getTime()
            ) {
                member.latestCallAt = log.called_at;
            }
            if (calledMs > new Date(member.lastHeardAt).getTime()) {
                member.lastHeardAt = log.called_at;
            }
        }

        const sortedMembers = Array.from(map.values()).sort(
            (a, b) =>
                new Date(b.lastHeardAt).getTime() -
                new Date(a.lastHeardAt).getTime()
        );

        return { members: sortedMembers, storiesThisWeek: weekCount };
    }, [stories, callLogs]);

    const completedChildrenByParent = useMemo(() => {
        const grouped = new Map<string, VaultStoryRecord[]>();
        for (const s of stories) {
            if (s.parent_story_id && s.status === "completed") {
                const list = grouped.get(s.parent_story_id) ?? [];
                list.push(s);
                grouped.set(s.parent_story_id, list);
            }
        }
        return grouped;
    }, [stories]);

    const storyIdSet = useMemo(() => new Set(stories.map((s) => s.id)), [stories]);

    const filteredStories = useMemo(() => {
        if (selectedMemberKey === "all") return stories;
        return stories.filter(
            (s) => normalizeMember(s.elder_name).key === selectedMemberKey
        );
    }, [stories, selectedMemberKey]);

    // Group completed child stories under their parent card instead of rendering as top-level cards
    const completedStories = useMemo(() => {
        return filteredStories.filter((s) => {
            if (s.status !== "completed") return false;
            if (selectedMemberKey === "all" && s.parent_story_id && storyIdSet.has(s.parent_story_id)) {
                return false;
            }
            return true;
        });
    }, [filteredStories, selectedMemberKey, storyIdSet]);

    const pendingStories = filteredStories.filter(
        (s) => s.status !== "completed"
    );

    const selectedMember = members.find((m) => m.key === selectedMemberKey);

    return (
        <div className="space-y-8">
            {members.length > 0 && (
                <section className="space-y-4">
                    {/* Quick Family Circle summary bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-linen bg-ivory px-4 py-3 text-sm">
                        <div className="flex flex-wrap items-center gap-2 font-medium text-ink">
                            <span className="font-serif text-base font-semibold">Family Circle</span>
                            <span className="text-umber">·</span>
                            <span className="text-umber">
                                {members.length}{" "}
                                {members.length === 1 ? "family member" : "family members"} connected
                            </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            {callLogs.length > 0 && (
                                <span className="rounded-full border border-emerald-700/25 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                                    {callLogs.length}{" "}
                                    {callLogs.length === 1 ? "call" : "calls"} logged
                                </span>
                            )}
                            <span className="rounded-full bg-parchment px-3 py-1 text-xs font-semibold text-umber">
                                {storiesThisWeek}{" "}
                                {storiesThisWeek === 1 ? "story" : "stories"} this week
                            </span>
                        </div>
                    </div>

                    {/* Horizontal row of Family Member filter pills/cards */}
                    <div
                        className="flex gap-3 overflow-x-auto pb-2"
                        role="tablist"
                        aria-label="Filter stories by family member"
                    >
                        <button
                            type="button"
                            role="tab"
                            aria-selected={selectedMemberKey === "all"}
                            onClick={() => setSelectedMemberKey("all")}
                            className={`flex shrink-0 flex-col justify-between rounded-2xl border px-4 py-3 text-left transition-colors ${
                                selectedMemberKey === "all"
                                    ? "border-terracotta bg-terracotta text-white"
                                    : "border-linen bg-ivory text-ink hover:border-terracotta"
                            }`}
                        >
                            <span className="font-serif text-base font-medium">All</span>
                            <span
                                className={`mt-1 text-xs font-medium ${
                                    selectedMemberKey === "all" ? "text-white/90" : "text-umber"
                                }`}
                            >
                                {stories.length}{" "}
                                {stories.length === 1 ? "story" : "stories"}
                            </span>
                        </button>

                        {members.map((member) => {
                            const isActive = selectedMemberKey === member.key;
                            const calledMoreRecently =
                                Boolean(member.latestCallAt) &&
                                new Date(member.latestCallAt!).getTime() >
                                    new Date(member.latestStoryAt).getTime();

                            return (
                                <div
                                    key={member.key}
                                    role="tab"
                                    tabIndex={0}
                                    aria-selected={isActive}
                                    onClick={() => setSelectedMemberKey(member.key)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" || e.key === " ") {
                                            e.preventDefault();
                                            setSelectedMemberKey(member.key);
                                        }
                                    }}
                                    className={`flex min-w-[180px] shrink-0 cursor-pointer flex-col justify-between rounded-2xl border px-4 py-3 text-left transition-colors ${
                                        isActive
                                            ? "border-terracotta bg-terracotta/10 ring-1 ring-terracotta"
                                            : "border-linen bg-ivory hover:border-terracotta"
                                    }`}
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <span className="font-serif text-base font-medium text-ink">
                                            {member.displayName}
                                        </span>
                                        <span className="rounded-full bg-parchment px-2 py-0.5 text-[11px] font-semibold text-umber">
                                            {member.totalCount}
                                        </span>
                                    </div>
                                    <div className="mt-2 flex items-center justify-between gap-3">
                                        {calledMoreRecently && member.latestCallAt ? (
                                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                                                {formatCalledBadge(member.latestCallAt)}
                                            </span>
                                        ) : (
                                            <span className="text-[11px] text-umber">
                                                Last heard: {formatRelativeTime(member.lastHeardAt)}
                                            </span>
                                        )}
                                        <Link
                                            href={`/?name=${encodeURIComponent(member.displayName)}`}
                                            onClick={(e) => e.stopPropagation()}
                                            className="whitespace-nowrap text-[11px] font-semibold text-terracotta hover:text-terracotta-dark"
                                        >
                                            + New Link
                                        </Link>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>
            )}

            {pendingStories.length > 0 && (
                <section className="space-y-2">
                    <h2 className="text-sm font-semibold text-umber">
                        Waiting for a story ({pendingStories.length})
                    </h2>
                    <div className="divide-y divide-linen border-y border-linen">
                        {pendingStories.map((story) => (
                            <PendingStoryRow key={story.id} story={story} />
                        ))}
                    </div>
                </section>
            )}

            <section className="space-y-6">
                {pendingStories.length > 0 && (
                    <h2 className="text-sm font-semibold text-umber">
                        Archived memories ({completedStories.length})
                    </h2>
                )}
                {completedStories.length === 0 ? (
                    <div className="card space-y-4 p-10 text-center">
                        <p className="font-serif text-xl">
                            {selectedMember
                                ? `No archived memories from ${selectedMember.displayName} yet.`
                                : "No memories saved yet."}
                        </p>
                        <Link
                            href={
                                selectedMember
                                    ? `/?name=${encodeURIComponent(selectedMember.displayName)}`
                                    : "/"
                            }
                            className="btn btn-primary"
                        >
                            {selectedMember
                                ? `Ask ${selectedMember.displayName} a Story →`
                                : "Start Your First Interview →"}
                        </Link>
                    </div>
                ) : (
                    <div className="space-y-8">
                        {completedStories.map((story) => (
                            <VaultStoryCard
                                key={story.id}
                                story={story}
                                perspectives={
                                    story.parent_story_id
                                        ? []
                                        : completedChildrenByParent.get(story.id) ?? []
                                }
                                canDelete={true}
                                onCallLogged={handleCallLogged}
                                onPerspectiveCreated={handlePerspectiveCreated}
                            />
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}
