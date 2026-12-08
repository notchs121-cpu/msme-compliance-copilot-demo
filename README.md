# MSME Compliance Copilot

A single-page React hackathon demo built for **Sri Balaji Foods Pvt Ltd** (a 32-person food-processing MSME in Karnataka) to track statutory licenses, automate certificate renewal extraction, and generate audit-ready compliance packs.

> **Disclaimer:** Assists compliance tracking. Not legal advice. Verify with your CA.

---

## Demo Story & Walkthrough

1. **Initial Risk State (`58 / 100`)**: Sri Balaji Foods has 7 statutory compliance items. Three issues are flagged:
   - **KSPCB Consent** — Expired 32 days ago (`15 May 2025`, critical risk)
   - **Fire NOC** — Missing from file (high risk)
   - **FSSAI License** — Expiring in 14 days (`30 Jun 2025`, high risk)
2. **Sample OCR Upload Flow**:
   - Click **Upload Document** and choose **Use sample FSSAI certificate** (no local files needed).
   - Watch the 3-stage `2.4s` extraction sequence (*Reading document…* → *Extracting fields (OCR)…* with shimmer placeholders → *Verifying with rules engine…*).
   - Review the staggered extracted fields with confidence chips (`>90%` emerald, `80–90%` amber) and click **Confirm & Save**.
3. **Animated Score Recovery (`58 → 82`)**:
   - The Recharts radial gauge animates smoothly from `58` to `82` (`1000ms`, `ease-out`) with a floating `+24` badge.
   - The FSSAI row flashes green and updates to `Valid` (`15 Jun 2027`).
   - The Copilot Executive Summary fades from the red **Action Required** state to the green **Audit Ready** state.
4. **Documents Vault & Reports**:
   - **Documents**: Search by document name, filter by status (`All`, `Valid`, `Expiring`, `Expired`), inspect extracted metadata via **View**, or upload the missing **Fire NOC**.
   - **Reports (`Compliance Pack`)**: Preview an A4-formatted submission pack, trigger **Download PDF** (`window.print()`), **Export CSV** (`Blob` download), or copy a shareable CA link.
5. **Persist & Reset**: All state persists in `localStorage`. Click **Reset Demo** in the sidebar to restore the initial `58` score between runs.

---

## Tech Stack

- **Framework**: React 18 + TypeScript + Vite 5
- **Styling & UI**: Tailwind CSS 3 + shadcn/ui primitives (`Badge`, `Button`, `Card`, `Dialog`, `Input`, `Label`)
- **Icons & Charts**: `lucide-react` + `recharts` (`RadialBarChart`)
- **Architecture**: Zero backend, zero auth, zero database — 100% client-side state persisted to `localStorage`

---

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Start local dev server
npm run dev

# 3. Build for production
npm run build

# 4. Preview production build
npm run preview
```

---

## Project Structure

```text
msme-compliance-copilot-demo/
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
├── tsconfig.json
├── vite.config.ts
├── README.md
└── src/
    ├── App.tsx                 # Dashboard, Document Vault, Reports, Upload OCR modal & print sheet
    ├── index.css               # Tailwind base styles, Inter typography & print/animation rules
    ├── main.tsx                # React root entry point
    ├── lib/
    │   └── utils.ts            # cn() Tailwind class merge helper
    └── components/ui/          # shadcn/ui primitive components
        ├── badge.tsx
        ├── button.tsx
        ├── card.tsx
        ├── dialog.tsx
        ├── input.tsx
        └── label.tsx
```
