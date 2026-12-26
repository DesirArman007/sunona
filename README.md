<div align="center">

# 🎙️ SunoNa
### *Voice-First Family Story Bridge for Indian Elders*

**Preserve your parents' and grandparents' life stories in their own voice and native language—with zero logins, zero typing, and one giant microphone button.**

[![Sarvam AI Hackathon](https://img.shields.io/badge/Sarvam_AI-Year--End_Hackathon-D97706?style=for-the-badge)](https://sarvam.ai)
[![Track](https://img.shields.io/badge/Track-Call_Family_More-10B981?style=for-the-badge)](#)
[![Languages](https://img.shields.io/badge/Indian_Languages-10_Supported-6366F1?style=for-the-badge)](#-supported-indian-languages)
[![Next.js](https://img.shields.io/badge/Next.js_16-App_Router-000000?style=for-the-badge&logo=nextdotjs)](#)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](#)

[Live Demo](#-live-demo) · [How It Works](#-how-it-works) · [Architecture](#%EF%B8%8F-system-architecture) · [Sarvam Stack](#-sarvam-ai-integration) · [Local Setup](#-local-setup)

</div>

---

## 🎯 Why SunoNa?

Most "call family more" apps stop at **reminder notifications**—they don't change what happens on the call, and once the call ends, nothing is left behind. Busy schedules clash, calls turn into 5-minute *"khana khaya?"* check-ins, and decades of irreplaceable family stories slowly fade away.

**SunoNa turns a 3-minute voice chat into a permanent, multilingual family heirloom.**

| What Most Apps Do | What **SunoNa** Does |
| :--- | :--- |
| Sends a nagging reminder to call | Sends a **Zero-Login WhatsApp Magic Link** with a specific memory prompt |
| Requires elders to navigate complex menus | Shows **one giant microphone button** localized in their native script |
| Records a static voice note | Runs a **warm, two-way AI interview** that listens and asks gentle follow-ups |
| Leaves raw audio buried in chat history | Builds a **searchable, translated Family Vault** + dubbed audio keepsake |

---

## 🚀 Live Demo

> **Testing for the Hackathon?** Click **`Try Demo Story →`** on the homepage to jump straight into a live Hindi voice interview in 1 click—no account or setup required.

- **Live App:** [https://sunona-eight.vercel.app](https://sunona-eight.vercel.app/)
- **Family Vault:** [https://sunona-eight.vercel.app/vault](https://sunona-eight.vercel.app/vault)
- **Demo Video:** *(Coming Day 4)*


---

## 🧭 How It Works

| Step 1 · Pick a Prompt | Step 2 · Elder Talks Naturally | Step 3 · Keep Forever |
| :--- | :--- | :--- |
| Choose who you're asking (*Dadi, Papa, Nani*), pick their language, and select a story prompt. Send the generated **Magic Link** on WhatsApp. | They open the link on their phone—no login, no app install. They tap the giant mic and speak naturally while **Sarvam 105B** & **Bulbul** guide the conversation. | **Sarvam 105B** turns the chat into a titled memory card, **Mayura** translates it across 10 languages, and **Content Studio** creates a dubbed audio keepsake. |

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    subgraph Client["Client Layer - Next.js 16"]
        Home["Family Creator (/)"]
        Elder["Elder Magic Link (/s/slug)"]
        Vault["Family Vault (/vault)"]
    end

    subgraph API["Next.js App Router APIs"]
        Create["POST /api/stories"]
        Turn["POST /api/stories/slug/turn"]
        Speak["POST /api/speak"]
        Archive["POST /api/stories/slug/archive"]
    end

    subgraph Sarvam["Sarvam AI Pipeline"]
        Saaras["Saaras v4 - STT"]
        LLM["Sarvam 105B - Conversations"]
        Bulbul["Bulbul v4 Flash - TTS"]
        Mayura["Mayura - 10-Lang Translate"]
        Studio["Content Studio - Keepsake"]
    end

    subgraph DB["Supabase"]
        PG[("PostgreSQL: stories & turns")]
        Bucket[("Storage: katha-audio")]
    end

    Home --> Create --> LLM --> Bulbul
    Create --> PG
    Home -.->|WhatsApp Link| Elder

    Elder -->|WebM or MP4 Audio| Turn
    Turn --> Saaras --> LLM --> Bulbul
    Bulbul -->|Base64 WAV| Elder
    Turn --> PG
    Elder -->|Replay Question| Speak --> Bulbul

    PG --> Archive --> LLM --> Mayura --> PG
    Archive --> Studio --> Bucket --> Vault
```


---

## 🧠 Sarvam AI Integration

Every Sarvam product in SunoNa powers a core step of the user journey:

| Product | Model / API | Exact Role in SunoNa | Status |
| :--- | :--- | :--- | :---: |
| **Saaras** | `saaras:v4` | Transcribes regional accents and natural elder speech from browser `MediaRecorder` blobs across 10 languages. | ✅ Live |
| **Sarvam 105B** | `sarvam-105b-conversations` | Acts as a warm, low-latency interviewer that references specific details and asks 1 gentle follow-up at a time. | ✅ Live |
| **Bulbul** | `bulbul:v4-flash` | Speaks back in a native, slightly slower (`0.95x`) companion voice mapped per language for elder clarity. | ✅ Live |
| **Mayura** | Sarvam Translate | Translates completed stories into English, Hinglish, and other Indian languages for the Family Vault. | 🚧 Day 2 |
| **Content Studio** | Audio Dubbing | Produces a polished, listenable audio keepsake of the elder's story for family commutes. | 🚧 Day 3 |

---

## 🇮🇳 Supported Indian Languages

All 10 languages dynamically localize the elder UI labels, STT recognition, LLM responses, and Bulbul companion voice.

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
│   └── schema.sql                       # PostgreSQL schema (stories, story_turns) & audio bucket
├── src/
│   ├── lib/
│   │   ├── sarvam.ts                    # Saaras STT, Sarvam 105B, Bulbul TTS, Mayura helpers
│   │   └── supabase.ts                  # Server-side Supabase admin client
│   ├── components/
│   │   └── ElderVoiceSession.tsx        # Zero-login giant mic UI & MediaRecorder voice loop
│   └── app/
│       ├── page.tsx                     # Landing page, 10-language creator & 1-click Judge Demo
│       ├── s/[slug]/page.tsx            # Elder Magic Link server page
│       └── api/
│           ├── speak/route.ts           # On-demand Bulbul TTS replay endpoint
│           └── stories/
│               ├── route.ts             # Create story & generate warm opening question
│               └── [slug]/turn/route.ts # Core Saaras -> Sarvam 105B -> Bulbul loop
└── .env.local                           # Local secrets (gitignored)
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
2. Run `supabase/schema.sql` in the **SQL Editor** to create the `stories` and `story_turns` tables plus the `katha-audio` storage bucket.

### 3. Configure Environment Variables

Create `.env.local` in the project root:

```env
SARVAM_API_KEY=your_sarvam_indus_api_key
NEXT_PUBLIC_SUPABASE_URL=[https://your-project-id.supabase.co](https://your-project-id.supabase.co)
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

### 4. Run Locally

```bash
npm run dev
```

Visit **`http://localhost:3000`** and click **`Try Demo Story →`** to test the full voice loop.

---

## 🗺️ 5-Day Hackathon Roadmap

- [x] **Day 1 (Dec 25):** Core **Saaras → Sarvam 105B → Bulbul** voice loop, Zero-Login Magic Link UI, 10-language creator, and 1-click Judge Demo Mode.
- [ ] **Day 2 (Dec 26–27):** Family Memory Vault dashboard, **Sarvam 105B** story summarization, **Mayura** multilingual translation, and Vercel production deployment.
- [ ] **Day 3 (Dec 28):** **Content Studio** dubbed audio keepsakes, mobile WhatsApp UX polish, and end-to-end testing across all 10 languages.
- [ ] **Day 4 (Dec 29):** Final UI polish, 2-minute demo video recording, and final hackathon submission.

---

<div align="center">
  <sub>Built with ❤️ for Indian families during the Sarvam AI Year-End Hackathon.</sub>
</div>
