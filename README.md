# Asaan Audit (Informal Economy Shield)

Mobile-first auditing app for handwritten Pakistani bills ("parchee").  
Built with Next.js 15, Tailwind CSS, and Gemini 1.5 Flash.

## Features

- Vision-based bill analysis for industry detection:
  - `AUTOMOTIVE`
  - `CONSTRUCTION`
- Local slang decoding for trade items (e.g. Goda, Chimta, Bori, Sariya)
- Tool-driven market rate verification via `verifyMarketRates(category, items)`
- "Financial Health Check" summary with total potential PKR savings
- Industrial dark mode UI with scan flow and processing skeleton

## Prerequisites

- Node.js 20+
- A Gemini API key

## Environment

Create a `.env.local` file:

```bash
GOOGLE_GENERATIVE_AI_API_KEY=your_key_here
```

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).
