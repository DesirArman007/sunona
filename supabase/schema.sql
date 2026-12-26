-- 1. Stories table (one per magic link sent to an elder)
create table public.stories (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null, -- short magic-link ID (e.g. "dadi-train-8f2a")
  elder_name text not null,
  sender_name TEXT,
  icebreaker_audio_url TEXT,
  prompt_topic text not null, -- e.g. "Tell me about your first train journey"
  language_code text not null default 'hi-IN',
  status text not null default 'active', -- 'active' | 'completed'
  summary_json jsonb, -- populated on Day 2/3 by Sarvam 105B + Mayura
  keepsake_audio_url text, -- populated on Day 3 by Content Studio
  created_at timestamptz not null default now()
);

-- 2. Conversation turns (elder speech + AI interviewer follow-ups)
create table public.story_turns (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  audio_url text,
  turn_index int not null,
  created_at timestamptz not null default now()
);

create index idx_story_turns_story_id on public.story_turns(story_id, turn_index);

-- 3. Disable RLS for Day 1 speed (lock down with slug-scoped policies on Day 3 if needed)
alter table public.stories disable row level security;
alter table public.story_turns disable row level security;

-- 4. Create a public storage bucket for audio recordings
insert into storage.buckets (id, name, public)
values ('story-audio', 'story-audio', true)
on conflict (id) do nothing;


