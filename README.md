Updated `README.md` with everything you shipped today—**Pass the Mic**, **Auto-Detected Heirloom Artifacts**, **Live Call Companion + Call Logging**, **Next Call Starters + `.ics` Scheduling**, and **Hinglish**—and fixed the broken Markdown URLs inside your `git clone` and `.env.local` code blocks.

```markdown
<div align="center">

# 🎙️ SunoNa
### *Voice-First Family Story Bridge for Indian Families*

**Preserve your parents', grandparents', and siblings' stories in their own voice and native language—with zero logins for elders, multi-perspective storytelling, heirloom keepsakes, and a Live Call Companion that brings families back to real phone calls.**

[![Sarvam AI Hackathon](https://img.shields.io/badge/Sarvam_AI-Year--End_Hackathon-D97706?style=for-the-badge)](https://sarvam.ai)
[![Track](https://img.shields.io/badge/Track-Resolution_06:_Call_Family_More-10B981?style=for-the-badge)](#)
[![Languages](https://img.shields.io/badge/Indian_Languages-10_+_Hinglish-6366F1?style=for-the-badge)](#-supported-indian-languages)
[![Next.js](https://img.shields.io/badge/Next.js_16-App_Router-000000?style=for-the-badge&logo=nextdotjs)](#)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](#)

[Live Demo](#-live-demo) · [Signature Features](#-signature-features) · [Architecture](#%EF%B8%8F-system-architecture) · [Sarvam Stack](#-sarvam-ai-integration) · [Local Setup](#-local-setup)

</div>

---

## 🎯 Why SunoNa?

Most "call family more" apps stop at **reminder notifications**—they don't change what happens on the call, and once the call ends, nothing is left behind. Busy schedules clash, calls turn into 2-minute *"khana khaya?"* check-ins, and decades of irreplaceable family stories slowly fade away.

**SunoNa turns a 3-minute voice chat into a living, multi-perspective family heirloom—and actively guides your next real phone call.**

| What Most Apps Do | What **SunoNa** Does |
| :--- | :--- |
| Sends a nagging reminder to call | Sends a **Zero-Login WhatsApp Magic Link** with a specific memory prompt |
| Requires elders to navigate English menus | Shows **one giant microphone button** with a **live audio waveform** in their native script |
| Captures a static, one-sided voice note | Runs a **warm AI interview**, lets relatives **Pass the Mic** to add their side, and extracts **Heirloom Artifacts** |
| Leaves raw audio buried in chat history | Powers a **Family Circle Vault** with **Hinglish translation**, **Next Call Starters**, **`.ics` scheduling**, and a **Live Call Companion** |

---

## 🚀 Live Demo

> **Testing for the Hackathon?** Click **`Try Demo Story →`** on the homepage (choose *Mummy, Papa, Dadi, Dada, Didi,* or *Bhaiya*) to jump straight into a live Hindi voice interview in 1 click—no account or setup required.

- **Live App:** [https://sunona-eight.vercel.app](https://sunona-eight.vercel.app/)
- **Family Vault:** [https://sunona-eight.vercel.app/vault](https://sunona-eight.vercel.app/vault)
- **Demo Video:** *(Coming Day 4)*

---

## ✨ Signature Features

- **Pass the Mic (Multi-Perspective Stories):** Tap **Pass the Mic** on any archived story to send a linked Magic Link to a second family member. SunoNa references what the first person shared, asks for *their* side of the story, and attaches both voices and summaries as switchable tabs (`Bhaiya's Side` | `Papa's Side`) on the same Memory Card.
- **Auto-Detected Heirloom Artifacts:** **Sarvam 105B** automatically detects the type of memory shared and renders a structured, bilingual keepsake card alongside the voice—a **Family Recipe Card**, a **Life Milestones Timeline**, or a **Family Wisdom** quote card.
- **Live Call Companion & Family Circle Tracking:** Open a distraction-free call sheet right on your phone while talking to family—complete with a story recap, checkable **Next Call Starters**, a one-tap **Open WhatsApp** button, and **Done — Log Call** to update your Family Circle's *"Last heard"* status in real time.
- **AI Next Call Starters + One-Click `.ics` Scheduling:** Every archived story generates 2–3 hyper-specific follow-up questions grounded in concrete transcript details, paired with a one-click **Schedule Call** button that downloads a native `.ics` calendar invite for Sunday morning with those questions inside.
- **Hinglish (Roman Hindi) + Synced Bulbul Audio:** Younger family members and NRIs can flip any story, heirloom card, and call starter into natural Romanized **Hinglish** while **Read Summary** routes to Devanagari Hindi under the hood so **Bulbul** pronounces it cleanly.
- **Downloadable QR Memory Postcards:** Generate shareable, print-ready Memory Postcards with embedded QR codes linking straight back to the family member's voice.

---

## 🧭 How It Works

| Step 1 · Pick a Prompt | Step 2 · Family Talks Naturally | Step 3 · Keep, Pass the Mic & Call Back |
| :--- | :--- | :--- |
| Sign in with Google, choose who you're asking (*Dadi, Papa, Mummy, Bhaiya, Didi*), pick their language, and send the **Magic Link** on WhatsApp. | They open the link on their phone—zero login, zero app install. They tap the giant mic, see a **live waveform** (with a 28s auto-stop timer), and speak naturally while **Sarvam 105B** & **Bulbul** guide the chat. | **Sarvam 105B** builds the Memory Card, **Heirloom Artifact**, and **Next Call Starters**; **Mayura** translates it (including **Hinglish**); and you can **Pass the Mic**, download a **QR Postcard**, schedule a call (`.ics`), or launch the **Live Call Companion**. |

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    subgraph Client["Client Layer - Next.js 16"]
        Home["Family Creator (/)"]
        Elder["Elder Magic Link (/s/slug)"]
        Vault["Family Circle Vault & Call Companion (/vault)"]
    end

    subgraph API["Next.js App Router APIs"]
        Create["POST /api/stories"]
        Turn["POST /api/stories/slug/turn"]
        Speak["POST /api/speak"]
        Archive["POST /api/stories/slug/archive"]
        Translate["POST /api/translate"]
        Calls["POST /api/calls"]
    end

    subgraph Sarvam["Sarvam AI Pipeline"]
        Saaras["Saaras v4 - STT"]
        LLM["Sarvam 105B - Conversations"]
        Bulbul["Bulbul v4 Flash - TTS"]
        Mayura["Mayura - 10-Lang + Hinglish"]
    end

    subgraph DB["Supabase"]
        PG[("PostgreSQL: stories, turns, call_logs")]
        Bucket[("Storage: katha-audio")]
    end

    Home --> Create --> LLM --> Bulbul
    Create --> PG
    Home -.->|WhatsApp Link| Elder

    Elder -->|WebM or MP4 Audio| Turn
    Turn --> Saaras --> LLM --> Bulbul
    Bulbul -->|Base64 WAV| Elder
    Turn --> PG
    Turn --> Bucket
    Elder -->|Replay Question| Speak --> Bulbul

    PG --> Archive --> LLM --> Mayura --> PG
    Vault --> Translate --> Mayura
    Vault --> Calls --> PG
    Bucket --> Vault
```

---

## 🧠 Sarvam AI Integration

Every Sarvam product in SunoNa powers a core step of the user journey:

| Product | Model / API | Exact Role in SunoNa | Status |
| :--- | :--- | :--- | :---: |
| **Saaras** | `saaras:v4` | Transcribes regional accents and natural speech from browser `MediaRecorder` blobs across 10 languages (paired with a 28s auto-stop timer). | ✅ Live |
| **Sarvam 105B** | `sarvam-105b-conversations` | Conducts warm native-language interviews (including multi-perspective Pass the Mic follow-ups), generates story summaries, extracts **Heirloom Artifacts**, and writes **Next Call Starters**. | ✅ Live |
| **Bulbul** | `bulbul:v4-flash` | Speaks back in a native, slightly slower (`0.95x`) companion voice mapped per language for elder clarity and Vault summary playback. | ✅ Live |
| **Mayura** | Sarvam Translate | Translates Memory Cards, Heirloom Artifacts, and Next Call Starters across 10 Indian languages, English, and Romanized **Hinglish**. | ✅ Live |

---

## 🇮🇳 Supported Indian Languages

All 10 languages dynamically localize the elder UI labels, STT recognition, LLM responses, and Bulbul companion voice—plus **English** and **Hinglish (Roman Hindi)** in the Family Vault.

<details>
<summary><b>View all 10 supported languages & Bulbul v4 Flash voice mappings</b></summary>
<br />

| Language | Code | Native Script | Bulbul v4 Flash Speaker |
| :--- | :--- | :--- | :--- |
| Hindi | `hi-IN` | हिन्दी | `roopa_hi_companion` |
| Bengali | `bn-IN` | বাংলা | `roopa_bn_conversational` |
| Tamil | `ta-IN` | தமிழ் | `meenakshi_ta_narration` |
| Telugu | `te-IN` | తెలుగు | `sravani_te_companion` |
| Marathi | `mr-IN` | मराठी | `ishita_mr_conversational` |
| Gujarati | `gu-IN` | ગુજરાતી | `pooja_gu_conversational` |
| Kannada | `kn-IN` | ಕನ್ನಡ | `chaitra_kn_conversation` |
| Malayalam | `ml-IN` | മലയാളം | `anagha_ml_companion` |
| Punjabi | `pa-IN` | ਪੰਜਾਬੀ | `anand_pa_conversation` |
| Odia | `od-IN` | ଓଡ଼ିଆ | `rashmita_or_companion` |

</details>

---

## 📂 Project Structure

<details>
<summary><b>View directory layout</b></summary>
<br />

```text
sunona/
├── supabase/
│   └── schema.sql                           # PostgreSQL schema (stories, story_turns, call_logs) & audio bucket
├── src/
│   ├── lib/
│   │   ├── sarvam.ts                        # Saaras STT, Sarvam 105B, Bulbul TTS, Mayura & Hinglish helpers
│   │   ├── supabase.ts                      # Supabase client & server helpers
│   │   ├── generatePostcard.ts              # HTML Canvas + QR Code Memory Postcard generator
│   │   ├── generateCalendarInvite.ts        # Client-side RFC 5545 .ics calendar invite generator
│   │   └── whatsapp.ts                      # Pre-filled WhatsApp Magic Link & Call Starter URLs
│   ├── components/
│   │   ├── ElderVoiceSession.tsx            # Zero-login giant mic UI, 28s auto-stop & Pass the Mic banner
│   │   ├── LiveWaveform.tsx                 # Web Audio API real-time microphone visualizer
│   │   ├── FamilyVaultContent.tsx           # Family Circle habit tracker & multi-perspective grouping
│   │   ├── VaultStoryCard.tsx               # Perspective tabs, voice playback, translation & actions
│   │   ├── HeirloomArtifactCard.tsx         # Auto-detected Recipe, Life Milestones & Wisdom cards
│   │   └── CallCompanionModal.tsx           # Live Call Sheet with checkable starters & call logging
│   └── app/
│       ├── page.tsx                         # Landing page, 10-language creator & 1-click Judge Demo
│       ├── s/[slug]/page.tsx                # Elder Magic Link server page
│       ├── vault/
│       │   ├── page.tsx                     # Private Family Circle Vault & habit tracker
│       │   └── [slug]/page.tsx              # Public shareable single-story keepsake page
│       └── api/
│           ├── calls/route.ts               # Log completed calls to update Family Circle status
│           ├── speak/route.ts               # On-demand Bulbul TTS replay endpoint
│           ├── translate/route.ts           # Parallel Mayura + Hinglish translation endpoint
│           └── stories/
│               ├── route.ts                 # Create story / Pass the Mic linked story
│               └── [slug]/
│                   ├── turn/route.ts        # Core Saaras -> Sarvam 105B -> Bulbul loop
│                   ├── archive/route.ts     # Summarize, extract artifact & generate call starters
│                   ├── artifact/route.ts    # On-demand Heirloom Artifact backfill
│                   └── call-starters/route.ts # On-demand Next Call Starters backfill
└── .env.local                               # Local secrets (gitignored)
```

</details>

---

## ⚡ Local Setup

### 1. Clone & Install

```bash
git clone [https://github.com/DesirArman007/sunona.git](https://github.com/DesirArman007/sunona.git)
cd sunona
npm install
```

### 2. Initialize Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Run `supabase/schema.sql` in the **SQL Editor** to create the `stories`, `story_turns`, and `call_logs` tables plus the `katha-audio` storage bucket.
3. Enable Google OAuth in **Authentication → Providers** for the private Family Vault.

### 3. Configure Environment Variables

Create `.env.local` in the project root:

```env
SARVAM_API_KEY=your_sarvam_indus_api_key
NEXT_PUBLIC_SUPABASE_URL=[https://your-project-id.supabase.co](https://your-project-id.supabase.co)
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

### 4. Run Locally

```bash
npm run dev
```

Visit **`http://localhost:3000`** and click **`Try Demo Story →`** to test the full voice loop.

---

## 🗺️ Hackathon Roadmap

- [x] **Day 1 (Dec 25):** Core **Saaras → Sarvam 105B → Bulbul** voice loop, Zero-Login Magic Link UI, 10-language creator, and 1-click Judge Demo Mode.
- [x] **Day 2 (Dec 26):** **Family Circle Vault**, **Sarvam 105B** story summarization, **Mayura** translation, one-tap **WhatsApp follow-up**, downloadable **QR Memory Postcards**, **live mic waveform + 28s auto-stop**, and Vercel production deployment.
- [x] **Day 3 (Dec 27):** **Hinglish (Roman Hindi)** translation, **AI Next Call Starters + `.ics` Scheduling**, **Live Call Companion** with real-time `call_logs` tracking, **Auto-Detected Heirloom Artifacts**, and **Pass the Mic** multi-perspective stories.
- [ ] **Day 4 (Dec 28):** Seed multi-member Family Circle stories, record 2-minute demo video, and final hackathon submission.

---

<div align="center">
  <sub>Built with ❤️ for Indian families during the Sarvam AI Year-End Hackathon.</sub>
</div>
```