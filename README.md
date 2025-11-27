## Neon Tempo — Exercise Pomodoro Trainer

Neon Tempo is a small Next.js (App Router + TypeScript + Tailwind) app for running structured exercise blocks with a Pomodoro-style timer, audio cues, and a GitHub-like streak calendar.

### Core ideas

- **Text → workout flow**: Paste a simple text routine like:

  ```text
  Goblet squats — 30 secs
  Kettlebell swings — 30 secs
  Left hand kettlebell row — 30 secs
  Right hand kettlebell row — 30 secs
  Rest 15 secs
  Deadlift kettlebell swing — 30 secs
  ```

  The app parses exercise names, durations, and an optional `Rest ...` line to build a full sequence.

- **Pomodoro-style timer**: Each exercise and rest block runs on a countdown with:
  - A **neon circular progress ring**
  - A **metronome-like beat** that intensifies in the last 10 seconds
  - Visual color states:
    - Teal for normal time
    - Yellow for the last 10 seconds
    - Red for the last 2 seconds

### Features

- **Dark neon UI**
  - Full-screen, dark theme with glowing timer ring and soft glassmorphism.
  - Large central timer optimized for readability while moving.

- **Exercise flow**
  - Add moves one-by-one with a name + duration.
  - Bulk paste an entire routine and let the parser infer seconds (`sec`, `s`, `min`, `m`, etc.).
  - Quickly see your current flow as labeled chips (`Goblet squats · 30s`, etc.).

- **Rest & sets**
  - **Between-move rest** (e.g. 15 seconds between each exercise).
  - **Number of sets** for the whole routine (e.g. repeat the same block 5 times).
  - **Between-set rest** (e.g. 45 seconds after each full set).
  - You can **adjust the set count live while the timer is running**:
    - Use the `−` / `+` buttons around the sets input
    - The minimum is clamped to the current set so you can always reduce remaining sets safely.

- **During-run controls**
  - **Start fresh**: resets to set 1 / move 1 and starts the timer.
  - **Pause / Resume**: toggles the countdown.
  - **Reset**: returns to the first move of the first set without changing the configured flow.
  - **Skip**:
    - Instantly finishes the current phase (exercise or rest) and jumps to the next:
      - Mid-set → next move or between-move rest (depending on your rest config)
      - Last move in a set → between-set rest or next set
      - Final move of final set → ends the routine

- **Sound control**
  - Beat is generated with the Web Audio API.
  - **“Sound on / Sound off”** toggle next to the main controls.
  - When muted, all metronome ticks and countdown intensification are disabled.

- **Focus mode**
  - While the timer is running, the main timer panel:
    - Expands across both columns on large screens
    - Slightly scales up with a smooth animation
  - The configuration sidebar:
    - Fades and slides out (opacity down, slight translate/scale)
    - Comes back when you pause or reset.

- **Saving workouts**
  - You can name a routine and **save it locally** (stored in `localStorage`).
  - Saved routines include:
    - Exercises (names + durations)
    - Between-move rest duration
    - Total set count
    - Between-set rest duration
  - Load a saved routine with one click; it restores the entire configuration.

- **Streak calendar (GitHub-style)**
  - Each day logs the **number of sets completed** when you finish a session.
  - A small contribution grid shows the last ~10 weeks:
    - Darker green = more sets completed on that day
    - Hover tooltip shows the date and the exact number of sets.
  - Data is stored in `localStorage` so you keep your streak on the same browser.

### Tech stack

- **Next.js** 14 (App Router, `src/app`)
- **TypeScript**
- **Tailwind CSS**
- **React hooks** + Web Audio API for the beat
- **localStorage** for routines and history persistence

### Running locally

```bash
pnpm install        # or `npm install` / `yarn`
pnpm dev            # or `npm run dev` / `yarn dev`
```

Then open `http://localhost:3000` in your browser.

### Notes / limitations

- Audio playback may require a user gesture (click `Start fresh`) depending on your browser’s autoplay policy.
- Saved workouts and the calendar are **per-browser and per-device**; they don’t sync to a server.
- This project is intended as a focused exercise/interval-timer playground rather than a full training log app.

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
