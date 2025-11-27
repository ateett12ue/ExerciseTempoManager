"use client";

import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type Exercise = {
  id: string;
  name: string;
  duration: number;
};

const defaultExercises: Exercise[] = [
  { id: "ex-goblet", name: "Goblet squats", duration: 30 },
  { id: "ex-swing", name: "Kettlebell swings", duration: 30 },
  { id: "ex-row-left", name: "Left-hand kettlebell row", duration: 30 },
  { id: "ex-row-right", name: "Right-hand kettlebell row", duration: 30 },
  { id: "ex-deadlift", name: "Deadlift kettlebell swing", duration: 30 },
];

const sampleRoutine = `Goblet squats — 30 secs
Kettlebell swings — 30 secs
Left hand kettlebell row — 30 secs
Right hand kettlebell row — 30 secs
Rest 15 secs
Deadlift kettlebell swing — 30 secs`;

const formatTime = (totalSeconds: number) => {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) {
    return "00:00";
  }

  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = Math.floor(totalSeconds % 60)
    .toString()
    .padStart(2, "0");

  return `${minutes}:${seconds}`;
};

const createId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2, 9);

const extractSeconds = (value: string): number | null => {
  const match = value.match(/(\d+)\s*(seconds?|secs?|s|minutes?|mins?|m)?/i);
  if (!match) return null;

  const numeric = Number.parseInt(match[1] ?? "0", 10);
  if (Number.isNaN(numeric)) return null;

  const unit = match[2]?.toLowerCase() ?? "s";
  return unit.startsWith("m") ? numeric * 60 : numeric;
};

export default function Home() {
  const [exercises, setExercises] = useState<Exercise[]>(defaultExercises);
  const [restDuration, setRestDuration] = useState(15);
  const [newMove, setNewMove] = useState({ name: "", duration: 30 });
  const [bulkInput, setBulkInput] = useState(sampleRoutine);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isRestPhase, setIsRestPhase] = useState(false);
  const [remainingTime, setRemainingTime] = useState(
    defaultExercises[0]?.duration ?? 0,
  );
  const [isRunning, setIsRunning] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);

  const ensureAudioContext = useCallback(() => {
    if (typeof window === "undefined") return null;
    if (!audioContextRef.current) {
      const AudioContextCtor =
        window.AudioContext ||
        (window as typeof window & {
          webkitAudioContext?: typeof AudioContext;
        }).webkitAudioContext;
      if (!AudioContextCtor) return null;
      audioContextRef.current = new AudioContextCtor();
    }

    if (audioContextRef.current.state === "suspended") {
      audioContextRef.current.resume();
    }

    return audioContextRef.current;
  }, []);

  const playBeat = useCallback(
    (secondsLeft: number) => {
      const ctx = ensureAudioContext();
      if (!ctx) return;

      const seconds = Math.max(secondsLeft, 0);
      const isFinalCountdown = seconds <= 10;
      const intensity = isFinalCountdown
        ? (10 - Math.max(seconds - 1, 0)) / 10
        : 0.2;

      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.type = "sine";
      oscillator.frequency.value = 180 + intensity * 220;
      gainNode.gain.value = 0.05 + intensity * 0.2;

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      const now = ctx.currentTime;
      oscillator.start(now);
      oscillator.stop(now + 0.15);
    },
    [ensureAudioContext],
  );

  const finishRoutine = useCallback(() => {
    setIsRunning(false);
    setIsRestPhase(false);
    setRemainingTime(0);
  }, []);

  const currentExercise = exercises[currentIndex];
  const nextExercise = exercises[currentIndex + 1];

  const routineDuration = useMemo(() => {
    if (!exercises.length) return 0;
    return exercises.reduce((total, move, index) => {
      const restSlots = index === exercises.length - 1 ? 0 : 1;
      return total + move.duration + restSlots * restDuration;
    }, 0);
  }, [exercises, restDuration]);

  const activePhaseDuration = isRestPhase
    ? restDuration
    : currentExercise?.duration ?? 0;

  const phaseProgress = activePhaseDuration
    ? ((activePhaseDuration - remainingTime) / activePhaseDuration) * 100
    : 0;

  const isComplete =
    hasStarted &&
    !isRunning &&
    !isRestPhase &&
    remainingTime === 0 &&
    currentIndex >= exercises.length - 1;

  const advancePhase = useCallback(() => {
    if (!exercises.length) {
      finishRoutine();
      return 0;
    }

    if (!isRestPhase && restDuration > 0) {
      setIsRestPhase(true);
      return restDuration;
    }

    const nextIndex = currentIndex + 1;
    if (nextIndex < exercises.length) {
      setCurrentIndex(nextIndex);
      setIsRestPhase(false);
      return exercises[nextIndex].duration;
    }

    finishRoutine();
    return 0;
  }, [currentIndex, exercises, finishRoutine, isRestPhase, restDuration]);

  useEffect(() => {
    if (!isRunning) return;

    if (remainingTime > 0) {
      playBeat(remainingTime);
    }

    const timer = window.setTimeout(() => {
      setRemainingTime((prev) => {
        if (prev > 1) {
          return prev - 1;
        }

        return advancePhase();
      });
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [isRunning, remainingTime, playBeat, advancePhase]);

  const startRoutine = () => {
    if (!exercises.length) return;
    ensureAudioContext();
    setCurrentIndex(0);
    setIsRestPhase(false);
    setRemainingTime(exercises[0].duration);
    setIsRunning(true);
    setHasStarted(true);
  };

  const togglePause = () => {
    if (!hasStarted) return;
    const nextState = !isRunning;
    if (nextState) {
      ensureAudioContext();
    }
    setIsRunning(nextState);
  };

  const resetRoutine = (nextMoves: Exercise[] = exercises) => {
    setIsRunning(false);
    setHasStarted(false);
    setIsRestPhase(false);
    setCurrentIndex(0);
    setRemainingTime(nextMoves[0]?.duration ?? 0);
  };

  const handleAddExercise = (event: FormEvent) => {
    event.preventDefault();
    if (!newMove.name.trim() || newMove.duration <= 0) return;

    const entry: Exercise = {
      id: createId(),
      name: newMove.name.trim(),
      duration: newMove.duration,
    };

    const nextMoves = [...exercises, entry];
    setExercises(nextMoves);
    setNewMove({ name: "", duration: 30 });
    resetRoutine(nextMoves);
  };

  const handleRemoveExercise = (id: string) => {
    const nextMoves = exercises.filter((exercise) => exercise.id !== id);
    setExercises(nextMoves);
    resetRoutine(nextMoves);
  };

  const handleBulkImport = () => {
    const lines = bulkInput
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    if (!lines.length) return;

    const parsedMoves: Exercise[] = [];
    let parsedRest = restDuration;

    lines.forEach((rawLine) => {
      const normalized = rawLine.replace(/[–—]/g, "-");

      if (/^rest/i.test(normalized)) {
        const possibleRest = extractSeconds(normalized);
        if (possibleRest) {
          parsedRest = Math.max(possibleRest, 5);
        }
        return;
      }

      const dashIndex = normalized.indexOf("-");
      const name =
        dashIndex >= 0 ? normalized.slice(0, dashIndex).trim() : normalized;

      const seconds =
        extractSeconds(normalized) ??
        extractSeconds(normalized.slice(dashIndex + 1)) ??
        30;

      parsedMoves.push({
        id: createId(),
        name: name || `Move ${parsedMoves.length + 1}`,
        duration: Math.max(seconds, 5),
      });
    });

    if (!parsedMoves.length) return;

    setExercises(parsedMoves);
    setRestDuration(parsedRest);
    setBulkInput("");
    resetRoutine(parsedMoves);
  };

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-10 text-slate-100">
      <div className="mx-auto max-w-6xl space-y-10">
        <header className="space-y-4 text-center md:text-left">
          <p className="text-sm uppercase tracking-[0.4em] text-cyan-400">
            Neon Tempo
          </p>
          <h1 className="text-4xl font-semibold sm:text-5xl">
            Exercise bot with a Pomodoro-style beat
          </h1>
          <p className="text-slate-300">
            Paste your routine, set a neon countdown, and let the metronome
            guide every swing, squat, and rest block.
          </p>
        </header>

        <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="rounded-3xl border border-white/10 bg-white/5 p-8 shadow-[0_0_80px_rgba(20,241,217,0.08)]">
            <div className="flex flex-col items-center gap-8 lg:flex-row lg:items-start">
              <div className="flex flex-col items-center gap-4">
                <div
                  className="neon-ring relative h-64 w-64 rounded-full border border-cyan-400/40 p-1"
                  style={{
                    background: `conic-gradient(#14f1d9 ${Math.min(
                      360,
                      phaseProgress * 3.6,
                    )}deg, rgba(15,23,42,0.7) 0deg)`,
                  }}
                >
                  <div className="absolute inset-3 rounded-full bg-slate-950/90 shadow-[inset_0_0_30px_rgba(0,0,0,0.6)]" />
                  <div className="absolute inset-10 flex flex-col items-center justify-center gap-2 rounded-full bg-slate-950/70 backdrop-blur">
                    <span className="text-sm uppercase tracking-[0.4em] text-cyan-300">
                      {isRestPhase ? "Rest" : "Move"}
                    </span>
                    <span className="neon-timer text-5xl font-semibold sm:text-6xl">
                      {formatTime(remainingTime)}
                    </span>
                  </div>
                </div>
                <p className="text-center text-sm text-slate-400">
                  Total session: {formatTime(routineDuration)}
                </p>
              </div>

              <div className="flex-1 space-y-6">
                <div className="rounded-2xl border border-white/10 bg-black/30 p-6">
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-400">
                    {isRestPhase ? "Up next" : "Current"}
                  </p>
                  <h2 className="text-2xl font-semibold text-white">
                    {isRestPhase
                      ? nextExercise?.name ?? "All done!"
                      : currentExercise?.name ?? "Add an exercise"}
                  </h2>
                  <p className="text-sm text-slate-400">
                    {isRestPhase
                      ? `Rest for ${restDuration}s`
                      : `${currentExercise?.duration ?? 0}s`}
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    className="rounded-full border border-cyan-500/60 px-6 py-2 text-sm font-semibold uppercase tracking-widest text-cyan-200 transition hover:bg-cyan-500/10"
                    onClick={startRoutine}
                  >
                    Start fresh
                  </button>
                  <button
                    className="rounded-full border border-white/20 px-6 py-2 text-sm font-semibold uppercase tracking-widest text-white transition hover:border-white/40"
                    onClick={togglePause}
                    disabled={!hasStarted}
                  >
                    {isRunning ? "Pause" : "Resume"}
                  </button>
                  <button
                    className="rounded-full border border-pink-500/60 px-6 py-2 text-sm font-semibold uppercase tracking-widest text-pink-200 transition hover:bg-pink-500/10"
                    onClick={resetRoutine}
                  >
                    Reset
                  </button>
                </div>

                <div className="space-y-2">
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-400">
                    Flow
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {exercises.map((exercise, index) => (
                      <span
                        key={exercise.id}
                        className={`rounded-full px-4 py-1 text-xs font-semibold tracking-widest ${
                          index === currentIndex && !isRestPhase
                            ? "bg-cyan-500/30 text-cyan-100"
                            : "bg-white/5 text-slate-300"
                        }`}
                      >
                        {exercise.name} · {exercise.duration}s
                      </span>
                    ))}
                  </div>
                </div>

                {isComplete && (
                  <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-4 text-sm text-emerald-200">
                    Session complete — breathe, hydrate, and save the set for
                    next time.
                  </div>
                )}
              </div>
            </div>
          </section>

          <section className="space-y-6 rounded-3xl border border-white/10 bg-black/40 p-6">
            <div className="space-y-2">
              <h3 className="text-lg font-semibold">Custom rest window</h3>
              <p className="text-sm text-slate-400">
                Applies automatically between every move.
              </p>
              <input
                type="number"
                min={5}
                max={600}
                value={restDuration}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setRestDuration(Number.isNaN(next) ? 0 : next);
                }}
                className="w-full rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-3 text-white outline-none focus:border-cyan-400"
              />
        </div>

            <form onSubmit={handleAddExercise} className="space-y-3">
              <h3 className="text-lg font-semibold">Add single move</h3>
              <input
                type="text"
                placeholder="Move name"
                value={newMove.name}
                onChange={(event) =>
                  setNewMove((prev) => ({ ...prev, name: event.target.value }))
                }
                className="w-full rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-3 text-white outline-none focus:border-cyan-400"
                required
              />
              <input
                type="number"
                min={5}
                max={600}
                value={newMove.duration}
                onChange={(event) =>
                  setNewMove((prev) => ({
                    ...prev,
                    duration: Number(event.target.value),
                  }))
                }
                className="w-full rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-3 text-white outline-none focus:border-cyan-400"
                required
              />
              <button
                type="submit"
                className="w-full rounded-2xl bg-cyan-500/80 py-3 text-sm font-semibold uppercase tracking-[0.3em] text-slate-950 transition hover:bg-cyan-400"
              >
                Add move
              </button>
            </form>

            <div className="space-y-3">
              <div>
                <h3 className="text-lg font-semibold">Paste an entire set</h3>
                <p className="text-sm text-slate-400">
                  We&apos;ll parse durations, rest cues, and build the flow for
                  you.
                </p>
              </div>
              <textarea
                value={bulkInput}
                onChange={(event) => setBulkInput(event.target.value)}
                className="min-h-[160px] w-full rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-3 text-sm text-slate-200 outline-none focus:border-cyan-400"
              />
              <button
                type="button"
                onClick={handleBulkImport}
                className="w-full rounded-2xl border border-cyan-500/50 px-4 py-3 text-sm font-semibold uppercase tracking-[0.3em] text-cyan-200 transition hover:bg-cyan-500/10"
              >
                Build from text
              </button>
            </div>

            <div className="space-y-3">
              <h3 className="text-lg font-semibold">Current lineup</h3>
              <ul className="space-y-3">
                {exercises.map((exercise, index) => (
                  <li
                    key={exercise.id}
                    className="flex items-center justify-between rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold">
                        {index + 1}. {exercise.name}
                      </p>
                      <p className="text-slate-400">{exercise.duration}s</p>
                    </div>
                    <button
                      onClick={() => handleRemoveExercise(exercise.id)}
                      className="text-xs uppercase tracking-[0.3em] text-pink-300 hover:text-pink-200"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
