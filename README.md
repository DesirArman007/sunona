Here is the updated `README.md` reflecting everything shipped on Day 2—including the **Family Circle** vault, **Memory Postcards with QR codes**, **WhatsApp follow-up loop**, **live audio waveform + 28s auto-stop**, and **Mayura** marked as live. I also fixed the broken Markdown link syntax inside your `git clone` and `.env.local` code blocks.

```markdown
<div align="center">

# 🎙️ SunoNa
### *Voice-First Family Story Bridge for Indian Families*

**Preserve your parents', grandparents', and siblings' stories in their own voice and native language—with zero logins for elders, one giant microphone button, and a WhatsApp-first loop that brings families back to real calls.**

[![Sarvam AI Hackathon](https://img.shields.io/badge/Sarvam_AI-Year--End_Hackathon-D97706?style=for-the-badge)](https://sarvam.ai)
[![Track](https://img.shields.io/badge/Track-Resolution_06:_Call_Family_More-10B981?style=for-the-badge)](#)
[![Languages](https://img.shields.io/badge/Indian_Languages-10_Supported-6366F1?style=for-the-badge)](#-supported-indian-languages)
[![Next.js](https://img.shields.io/badge/Next.js_16-App_Router-000000?style=for-the-badge&logo=nextdotjs)](#)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](#)

[Live Demo](#-live-demo) · [How It Works](#-how-it-works) · [Architecture](#%EF%B8%8F-system-architecture) · [Sarvam Stack](#-sarvam-ai-integration) · [Local Setup](#-local-setup)

</div>

---

## 🎯 Why SunoNa?

Most "call family more" apps stop at **reminder notifications**—they don't change what happens on the call, and once the call ends, nothing is left behind. Busy schedules clash, calls turn into 2-minute *"khana khaya?"* check-ins, and decades of irreplaceable family stories slowly fade away.

**SunoNa turns a 3-minute voice chat into a permanent, multilingual family heirloom—and a habit that sparks your next real phone call.**

| What Most Apps Do | What **SunoNa** Does |
| :--- | :--- |
| Sends a nagging reminder to call | Sends a **Zero-Login WhatsApp Magic Link** with a specific memory prompt |
| Requires elders to navigate English menus | Shows **one giant microphone button** with a **live audio waveform** in their native script |
| Records a static voice note | Runs a **warm, two-way AI interview** that listens and asks gentle follow-ups |
| Leaves raw audio buried in chat history | Builds a **Family Circle Vault** with translations, **downloadable QR Memory Postcards**, and **one-tap WhatsApp follow-ups** |

---

## 🚀 Live Demo

> **Testing for the Hackathon?** Click **`Try Demo Story →`** on the homepage (choose *Mummy, Papa, Dadi, Dada, Didi,* or *Bhaiya*) to jump straight into a live Hindi voice interview in 1 click—no account or setup required.

- **Live App:** [https://sunona-eight.vercel.app](https://sunona-eight.vercel.app/)
- **Family Vault:** [https://sunona-eight.vercel.app/vault](https://sunona-eight.vercel.app/vault)
- **Demo Video:** *(Coming Day 4)*

---

## 🧭 How It Works

| Step 1 · Pick a Prompt | Step 2 · Family Talks Naturally | Step 3 · Keep & Call Back |
| :--- | :--- | :--- |
| Sign in with Google, choose who you're asking (*Dadi, Papa, Mummy, Bhaiya, Didi*), pick their language, and send the **Magic Link** on WhatsApp. | They open the link on their phone—zero login, zero app install. They tap the giant mic, see a **live waveform** (with an automatic 28s turn timer), and speak naturally while **Sarvam 105B** & **Bulbul** guide the chat. | **Sarvam 105B** summarizes the story into a titled memory card, **Mayura** translates it, and your **Family Circle Vault** lets you download a **QR Memory Postcard** or tap **Call / Follow up on WhatsApp**. |

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    subgraph Client["Client Layer - Next.js 16"]
        Home["Family Creator (/)"]
        Elder["Elder Magic Link (/s/slug)"]
        Vault["Family Circle Vault (/vault)"]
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
| **Saaras** | `saaras:v4` | Transcribes regional accents and natural speech from browser `MediaRecorder` blobs across 10 languages (paired with a 28s auto-stop timer). | ✅ Live |
| **Sarvam 105B** | `sarvam-105b-conversations` | Acts as a warm, culturally natural interviewer that asks 1 gentle follow-up at a time and generates titled story summaries. | ✅ Live |
| **Bulbul** | `bulbul:v4-flash` | Speaks back in a native, slightly slower (`0.95x`) companion voice mapped per language for elder clarity. | ✅ Live |
| **Mayura** | Sarvam Translate | Translates completed stories into English and other Indian languages inside the Family Vault. | ✅ Live |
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
│   │   ├── supabase.ts                  # Supabase client & server helpers
│   │   └── generatePostcard.ts          # HTML Canvas + QR Code Memory Postcard generator
│   ├── components/
│   │   ├── ElderVoiceSession.tsx        # Zero-login giant mic UI, 28s auto-stop & voice loop
│   │   ├── LiveWaveform.tsx             # Web Audio API real-time microphone visualizer
│   │   └── VaultStoryCard.tsx           # Story playback, Mayura translation, WhatsApp & Postcard actions
│   └── app/
│       ├── page.tsx                     # Landing page, 10-language creator & 1-click Judge Demo
│       ├── s/[slug]/page.tsx            # Elder Magic Link server page
│       ├── vault/
│       │   ├── page.tsx                 # Private Family Circle Vault & habit tracker
│       │   └── [slug]/page.tsx          # Public shareable single-story keepsake page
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

## 🗺️ 5-Day Hackathon Roadmap

- [x] **Day 1 (Dec 25):** Core **Saaras → Sarvam 105B → Bulbul** voice loop, Zero-Login Magic Link UI, 10-language creator, and 1-click Judge Demo Mode.
- [x] **Day 2 (Dec 26):** **Family Circle Vault** with habit tracking, **Sarvam 105B** story summarization, **Mayura** translation, one-tap **WhatsApp follow-up**, downloadable **QR Memory Postcards**, **live mic waveform + 28s auto-stop**, and Vercel production deployment.
- [ ] **Day 3 (Dec 28):** **Content Studio** dubbed audio keepsakes, mobile WhatsApp UX polish, and end-to-end testing across all 10 languages.
- [ ] **Day 4 (Dec 29):** Final UI polish, 2-minute demo video recording, and final hackathon submission.

---

<div align="center">
  <sub>Built with ❤️ for Indian families during the Sarvam AI Year-End Hackathon.</sub>
</div>
```

Once you paste and commit that, you're set for tonight. Want a quick commit message for the README update?