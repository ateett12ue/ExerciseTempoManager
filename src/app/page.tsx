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

type IntervalTemplate = {
  id: string;
  label: string;
  workSeconds: number;
  restSeconds: number;
  defaultRounds: number;
  description: string;
  bestFor: string;
};

const INTERVAL_TEMPLATES: IntervalTemplate[] = [
  {
    id: "tabata-20-10",
    label: "Quick Tabata 20/10 × 8",
    workSeconds: 20,
    restSeconds: 10,
    defaultRounds: 8,
    description: "20s work / 10s rest for 8 rounds",
    bestFor: "Fat burn, warmups, short intense sessions",
  },
  {
    id: "hiit-30-15",
    label: "HIIT 30/15 × 10",
    workSeconds: 30,
    restSeconds: 15,
    defaultRounds: 10,
    description: "30s work / 15s rest for ~10 rounds",
    bestFor: "Bodyweight + cardio",
  },
  {
    id: "hiit-40-20",
    label: "HIIT 40/20 × 8",
    workSeconds: 40,
    restSeconds: 20,
    defaultRounds: 8,
    description: "40s work / 20s rest for 8 rounds",
    bestFor: "Kettlebell + mixed strength",
  },
  {
    id: "strength-45-15",
    label: "Strength 45/15 × 6",
    workSeconds: 45,
    restSeconds: 15,
    defaultRounds: 6,
    description: "45s work / 15s rest for 6 rounds",
    bestFor: "Slower hinge, squat, push work",
  },
  {
    id: "emom-45-15",
    label: "EMOM 45/15 × 10",
    workSeconds: 45,
    restSeconds: 15,
    defaultRounds: 10,
    description: "Every minute: 45s work / 15s rest for ~10 minutes",
    bestFor: "Swings, pushups, squats",
  },
  {
    id: "emom-30-30",
    label: "EMOM 30/30 × 12",
    workSeconds: 30,
    restSeconds: 30,
    defaultRounds: 12,
    description: "Every minute: 30s work / 30s rest for ~12 minutes",
    bestFor: "Cardio + high-skill moves",
  },
  {
    id: "low-impact-40-20",
    label: "Low Impact 40/20 × 8",
    workSeconds: 40,
    restSeconds: 20,
    defaultRounds: 8,
    description: "40s work / 20s rest for 8 rounds",
    bestFor: "Beginner or low-impact sessions",
  },
  {
    id: "mobility-45-15",
    label: "Mobility Flow 45/15 × 8",
    workSeconds: 45,
    restSeconds: 15,
    defaultRounds: 8,
    description: "45s mobility / 15s transition across 8 moves",
    bestFor: "Warmup, cooldown, or recovery days",
  },
  {
    id: "kb-power-30-30",
    label: "Kettlebell Power 30/30 × 10",
    workSeconds: 30,
    restSeconds: 30,
    defaultRounds: 10,
    description: "30s kettlebell / 30s rest for 10 rounds",
    bestFor: "Swings, cleans, deadlifts",
  },
  {
    id: "cardio-burst-20-20",
    label: "Cardio Burst 20/20 × 12",
    workSeconds: 20,
    restSeconds: 20,
    defaultRounds: 12,
    description: "20s fast cardio / 20s rest for 12 rounds",
    bestFor: "High knees, butt kicks, fast feet",
  },
];

type SavedWorkout = {
  id: string;
  name: string;
  exercises: Exercise[];
  restDuration: number;
  totalSets: number;
  setRestDuration: number;
  createdAt: string;
};

type HistorySession = {
  id: string;
  presetName: string;
  setsCompleted: number;
  exercisesPerSet: number;
  finishedAt: string;
};

type WorkoutHistoryDay = {
  totalSets: number;
  sessions: HistorySession[];
};

type WorkoutHistory = Record<string, WorkoutHistoryDay>;

const dateKeyFor = (date: Date) => date.toISOString().slice(0, 10);

export default function Home() {
  const [exercises, setExercises] = useState<Exercise[]>(defaultExercises);
  const [restDuration, setRestDuration] = useState(15);
  const [newMove, setNewMove] = useState({ name: "", duration: 30 });
  const [bulkInput, setBulkInput] = useState(sampleRoutine);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [totalSets, setTotalSets] = useState(1);
  const [currentSet, setCurrentSet] = useState(1);
  const [betweenSetRestDuration, setBetweenSetRestDuration] = useState(45);
  const [isSetRestPhase, setIsSetRestPhase] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isRestPhase, setIsRestPhase] = useState(false);
  const [remainingTime, setRemainingTime] = useState(
    defaultExercises[0]?.duration ?? 0,
  );
  const [isRunning, setIsRunning] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [savedWorkouts, setSavedWorkouts] = useState<SavedWorkout[]>([]);
  const [routineName, setRoutineName] = useState("");
  const [history, setHistory] = useState<WorkoutHistory>({});
  const [activePresetName, setActivePresetName] = useState("Untitled set");
  const [hoveredDayKey, setHoveredDayKey] = useState<string | null>(null);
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
      if (!soundEnabled) return;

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
    [ensureAudioContext, soundEnabled],
  );

  const finishRoutine = useCallback(() => {
    setIsRunning(false);
    setIsRestPhase(false);
    setIsSetRestPhase(false);
    setRemainingTime(0);
  }, []);

  const currentExercise = exercises[currentIndex];
  const nextExercise = exercises[currentIndex + 1];

  const routineDuration = useMemo(() => {
    if (!exercises.length) return 0;

    const singleSetDuration = exercises.reduce((total, move, index) => {
      const restSlots = index === exercises.length - 1 ? 0 : 1;
      return total + move.duration + restSlots * restDuration;
    }, 0);

    const sets = Math.max(totalSets, 1);
    const betweenSetsCount = Math.max(sets - 1, 0);

    return singleSetDuration * sets + betweenSetsCount * betweenSetRestDuration;
  }, [exercises, restDuration, totalSets, betweenSetRestDuration]);

  const totalActiveSeconds = useMemo(() => {
    if (!exercises.length) return 0;
    const perSetActive = exercises.reduce(
      (total, move) => total + move.duration,
      0,
    );
    return perSetActive * Math.max(totalSets, 1);
  }, [exercises, totalSets]);

  const totalRestSeconds = useMemo(
    () => Math.max(routineDuration - totalActiveSeconds, 0),
    [routineDuration, totalActiveSeconds],
  );

  const activePhaseDuration = isRestPhase
    ? isSetRestPhase
      ? betweenSetRestDuration
      : restDuration
    : currentExercise?.duration ?? 0;

  const phaseProgress = activePhaseDuration
    ? ((activePhaseDuration - remainingTime) / activePhaseDuration) * 100
    : 0;

  const isComplete =
    hasStarted &&
    !isRunning &&
    !isRestPhase &&
    remainingTime === 0 &&
    currentIndex >= exercises.length - 1 &&
    currentSet >= totalSets;

  const advancePhase = useCallback(() => {
    if (!exercises.length) {
      finishRoutine();
      return 0;
    }

    const lastExerciseIndex = exercises.length - 1;

    // From an exercise phase
    if (!isRestPhase) {
      const isLastExerciseInSet = currentIndex === lastExerciseIndex;

      // Mid-set: go to between-move rest, or skip straight to next move
      if (!isLastExerciseInSet) {
        if (restDuration > 0) {
          setIsRestPhase(true);
          setIsSetRestPhase(false);
          return restDuration;
        }

        const nextIndex = currentIndex + 1;
        setCurrentIndex(nextIndex);
        setIsRestPhase(false);
        setIsSetRestPhase(false);
        return exercises[nextIndex].duration;
      }

      // End of set
      const isLastSet = currentSet >= totalSets;
      if (!isLastSet) {
        // Between-sets rest if configured
        if (betweenSetRestDuration > 0) {
          setIsRestPhase(true);
          setIsSetRestPhase(true);
          return betweenSetRestDuration;
        }

        // No between-sets rest: jump straight to next set
        setCurrentSet((set) => set + 1);
        setCurrentIndex(0);
        setIsRestPhase(false);
        setIsSetRestPhase(false);
        return exercises[0].duration;
      }

      // Final exercise of final set
      finishRoutine();
      return 0;
    }

    // From a rest phase
    if (isSetRestPhase) {
      // Finished between-sets rest -> next set
      setCurrentSet((set) => set + 1);
      setCurrentIndex(0);
      setIsRestPhase(false);
      setIsSetRestPhase(false);
      return exercises[0].duration;
    }

    // Finished between-move rest -> next move in same set
    const nextIndex = currentIndex + 1;
    if (nextIndex < exercises.length) {
      setCurrentIndex(nextIndex);
      setIsRestPhase(false);
      setIsSetRestPhase(false);
      return exercises[nextIndex].duration;
    }

    finishRoutine();
    return 0;
  }, [
    currentIndex,
    currentSet,
    exercises,
    finishRoutine,
    isRestPhase,
    isSetRestPhase,
    restDuration,
    betweenSetRestDuration,
    totalSets,
  ]);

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
    setCurrentSet(1);
    setCurrentIndex(0);
    setIsRestPhase(false);
    setIsSetRestPhase(false);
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
    setIsSetRestPhase(false);
    setCurrentSet(1);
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

  // Persist saved workouts and history in localStorage
  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const rawRoutines = window.localStorage.getItem("neon-tempo-routines");
      if (rawRoutines) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSavedWorkouts(JSON.parse(rawRoutines));
      }
    } catch {
      // ignore
    }

    try {
      const rawHistory = window.localStorage.getItem("neon-tempo-history");
      if (rawHistory) {
        const parsed = JSON.parse(rawHistory) as
          | Record<string, number | WorkoutHistoryDay>
          | undefined;

        if (parsed && typeof parsed === "object") {
          const normalized: WorkoutHistory = {};

          Object.entries(parsed).forEach(([date, value]) => {
            if (typeof value === "number") {
              normalized[date] = {
                totalSets: value,
                sessions: [],
              };
            } else if (
              value &&
              typeof value === "object" &&
              typeof (value as WorkoutHistoryDay).totalSets === "number" &&
              Array.isArray((value as WorkoutHistoryDay).sessions)
            ) {
              normalized[date] = value as WorkoutHistoryDay;
            }
          });

          setHistory(normalized);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      "neon-tempo-routines",
      JSON.stringify(savedWorkouts),
    );
  }, [savedWorkouts]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem("neon-tempo-history", JSON.stringify(history));
  }, [history]);

  const recordCompletion = useCallback(
    (setsCompleted: number) => {
      const todayKey = dateKeyFor(new Date());
      const trimmedName = routineName.trim();
      const displayName =
        trimmedName || activePresetName || "Untitled set";

      const session: HistorySession = {
        id: createId(),
        presetName: displayName,
        setsCompleted: Math.max(setsCompleted, 0),
        exercisesPerSet: exercises.length,
        finishedAt: new Date().toISOString(),
      };

      setHistory((prev) => {
        const existing = prev[todayKey];
        if (!existing) {
          return {
            ...prev,
            [todayKey]: {
              totalSets: session.setsCompleted,
              sessions: [session],
            },
          };
        }

        return {
          ...prev,
          [todayKey]: {
            totalSets: existing.totalSets + session.setsCompleted,
            sessions: [...existing.sessions, session],
          },
        };
      });
    },
    [activePresetName, exercises.length, routineName],
  );

  useEffect(() => {
    if (isComplete) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      recordCompletion(currentSet);
    }
  }, [isComplete, recordCompletion, currentSet]);

  const handleSaveWorkout = () => {
    const trimmedName = routineName.trim() || "Untitled set";
    if (!exercises.length) return;

    const workout: SavedWorkout = {
      id: createId(),
      name: trimmedName,
      exercises,
      restDuration,
      totalSets,
      setRestDuration: betweenSetRestDuration,
      createdAt: new Date().toISOString(),
    };

    setSavedWorkouts((prev) => [workout, ...prev].slice(0, 30));
    setRoutineName("");
    setActivePresetName(trimmedName);
  };

  const handleLoadWorkout = (workout: SavedWorkout) => {
    setExercises(workout.exercises);
    setRestDuration(workout.restDuration);
    setTotalSets(workout.totalSets);
    setBetweenSetRestDuration(workout.setRestDuration);
    resetRoutine(workout.exercises);
    setActivePresetName(workout.name);
  };

  const calendarWeeks = useMemo(() => {
    const today = new Date();
    const totalDays = 7 * 10; // last ~10 weeks
    const start = new Date(today);
    start.setDate(start.getDate() - (totalDays - 1));

    const days: { date: Date; key: string; count: number }[] = [];

    for (let i = 0; i < totalDays; i += 1) {
      const date = new Date(start);
      date.setDate(start.getDate() + i);
      const key = dateKeyFor(date);
      days.push({
        date,
        key,
        count: history[key]?.totalSets ?? 0,
      });
    }

    const weeks: { date: Date; key: string; count: number }[][] = [];
    for (let i = 0; i < days.length; i += 7) {
      weeks.push(days.slice(i, i + 7));
    }

    return weeks;
  }, [history]);

  const intensityLevelFor = (count: number) => {
    if (count === 0) return 0;
    if (count === 1) return 1;
    if (count === 2) return 2;
    if (count <= 4) return 3;
    return 4;
  };

  const ringColor =
    remainingTime <= 2
      ? "#f97373"
      : remainingTime <= 10
        ? "#facc15"
        : "#14f1d9";

  const isFocusMode = isRunning;

  const applyIntervalTemplate = (template: IntervalTemplate) => {
    const updatedExercises =
      exercises.length > 0 ? exercises : defaultExercises;

    const templatedExercises = updatedExercises.map((exercise) => ({
      ...exercise,
      duration: template.workSeconds,
    }));

    const presetName = template.label;

    setExercises(templatedExercises);
    setRestDuration(template.restSeconds);
    setTotalSets(template.defaultRounds);
    setActivePresetName(presetName);
    setRoutineName(presetName);

    const lines: string[] = templatedExercises.map((exercise) => {
      return `${exercise.name} — ${template.workSeconds} secs`;
    });
    if (template.restSeconds > 0) {
      lines.push(`Rest ${template.restSeconds} secs`);
    }
    setBulkInput(lines.join("\n"));

    // Soft reset so the next start uses the new config
    setIsRunning(false);
    setHasStarted(false);
    setIsRestPhase(false);
    setIsSetRestPhase(false);
    setCurrentSet(1);
    setCurrentIndex(0);
    setRemainingTime(templatedExercises[0]?.duration ?? 0);
  };

  const skipCurrentPhase = () => {
    if (!isRunning) return;
    const nextDuration = advancePhase();
    setRemainingTime(nextDuration);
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

        <div
          className={`grid gap-8 transition-all duration-500 lg:grid-cols-2`}
        >
          <section
            className={`rounded-3xl border border-white/10 bg-white/5 p-8 shadow-[0_0_80px_rgba(20,241,217,0.08)] transition-all duration-500 ${
              isFocusMode ? "lg:col-span-2 scale-[1.02]" : ""
            }`}
          >
            <div className="flex flex-col items-center gap-8 lg:flex-row lg:items-start">
              <div className="flex flex-col items-center gap-4">
                <div className="relative flex items-center justify-center">
                  <div
                    className="neon-ring relative h-64 w-64 rounded-full border border-cyan-400/40 p-1 transition-all duration-500"
                    style={{
                      background: `conic-gradient(${ringColor} ${Math.min(
                        360,
                        phaseProgress * 3.6,
                      )}deg, rgba(15,23,42,0.7) 0deg)`,
                    }}
                  >
                  <div className="absolute inset-3 rounded-full bg-slate-950/90 shadow-[inset_0_0_30px_rgba(0,0,0,0.6)]" />
                  <div className="absolute inset-10 flex flex-col items-center justify-center gap-2 rounded-full bg-slate-950/70 backdrop-blur">
                    <div className="flex flex-col items-center gap-1">
                      <span className="text-xs uppercase tracking-[0.4em] text-cyan-300">
                        {isRestPhase ? "Rest" : "Move"}
                      </span>
                      <span className="text-[10px] uppercase tracking-[0.3em] text-slate-500">
                        Set {currentSet}/{totalSets}
                      </span>
                    </div>
                    <span className="neon-timer text-5xl font-semibold sm:text-6xl">
                      {formatTime(remainingTime)}
                    </span>
                  </div>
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
                      ? isSetRestPhase
                        ? `Set rest · ${betweenSetRestDuration}s`
                        : `Rest for ${restDuration}s`
                      : `${currentExercise?.duration ?? 0}s`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    className="w-32 rounded-full border border-cyan-500/60 px-6 py-2 text-sm font-semibold uppercase tracking-widest text-cyan-200 transition hover:bg-cyan-500/10"
                    onClick={startRoutine}
                  >
                    Start fresh
                  </button>
                  {isRunning && (
                    <button
                      className="w-32 rounded-full border border-amber-400/60 px-6 py-2 text-sm font-semibold uppercase tracking-widest text-amber-200 transition hover:bg-amber-500/10"
                      onClick={skipCurrentPhase}
                    >
                      Skip
                    </button>
                  )}
                  <button
                    className="w-32 rounded-full border border-white/20 px-6 py-2 text-sm font-semibold uppercase tracking-widest text-white transition hover:border-white/40"
                    onClick={togglePause}
                    disabled={!hasStarted}
                  >
                    {isRunning ? "Pause" : "Resume"}
                  </button>
                  <button
                    className="w-32 rounded-full border border-pink-500/60 px-6 py-2 text-sm font-semibold uppercase tracking-widest text-pink-200 transition hover:bg-pink-500/10"
                    onClick={() => resetRoutine()}
                  >
                    Reset
                  </button>
                  <button
                    className={`ml-auto rounded-full border px-4 py-1 text-xs font-semibold uppercase tracking-[0.25em] transition ${
                      soundEnabled
                        ? "border-emerald-500/60 text-emerald-200 hover:bg-emerald-500/10"
                        : "border-slate-500/60 text-slate-300 hover:bg-slate-700/40"
                    }`}
                    onClick={() => setSoundEnabled((prev) => !prev)}
                  >
                    {soundEnabled ? "Sound on" : "Sound off"}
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
                  <div className="space-y-3 rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-4 text-sm text-emerald-50">
                    <p className="text-xs font-semibold uppercase tracking-[0.3em] text-emerald-200">
                      Session complete
                    </p>
                    <div className="grid gap-2 text-xs sm:grid-cols-2">
                      <div>
                        <p className="text-emerald-100">
                          Sets finished:{" "}
                          <span className="font-semibold">
                            {currentSet}/{totalSets}
                          </span>
                        </p>
                        <p className="text-emerald-100">
                          Active time:{" "}
                          <span className="font-semibold">
                            {formatTime(totalActiveSeconds)}
                          </span>
                        </p>
                      </div>
                      <div>
                        <p className="text-emerald-100">
                          Rest time:{" "}
                          <span className="font-semibold">
                            {formatTime(totalRestSeconds)}
                          </span>
                        </p>
                        <p className="text-emerald-100">
                          Total session:{" "}
                          <span className="font-semibold">
                            {formatTime(routineDuration)}
                          </span>
                        </p>
                      </div>
                    </div>
                    <p className="text-[11px] text-emerald-100/90">
                      Log saved to your streak calendar — hydrate, breathe, and
                      you&apos;re good to go.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>

          <section
            className={`space-y-6 rounded-3xl border border-white/10 bg-black/40 p-6 transition-all duration-500 ${
              isFocusMode
                ? "pointer-events-none opacity-0 lg:translate-x-6 lg:scale-95"
                : "opacity-100"
            }`}
          >
            <div className="space-y-3">
              <h3 className="text-lg font-semibold">Streak calendar</h3>
              <p className="text-xs text-slate-400">
                Hover a day to see sets and presets you ran.
              </p>
              {(() => {
                const activeHistory =
                  hoveredDayKey != null ? history[hoveredDayKey] : undefined;
                return (
                  <div className="flex gap-4 rounded-2xl border border-white/10 bg-slate-900/60 p-3">
                    <div className="flex gap-1">
                      {calendarWeeks.map((week, weekIndex) => (
                        <div key={weekIndex} className="flex flex-col gap-1">
                          {week.map((day) => {
                            const level = intensityLevelFor(day.count);
                            const colorClass =
                              level === 0
                                ? "bg-slate-900"
                                : level === 1
                                  ? "bg-emerald-900"
                                  : level === 2
                                    ? "bg-emerald-700"
                                    : level === 3
                                      ? "bg-emerald-500"
                                      : "bg-emerald-300";

                            return (
                              <button
                                key={day.key}
                                type="button"
                                className={`h-3 w-3 rounded-[3px] ${colorClass}`}
                                onMouseEnter={() => setHoveredDayKey(day.key)}
                                onMouseLeave={() =>
                                  setHoveredDayKey((prev) =>
                                    prev === day.key ? null : prev,
                                  )
                                }
                                onFocus={() => setHoveredDayKey(day.key)}
                                onBlur={() =>
                                  setHoveredDayKey((prev) =>
                                    prev === day.key ? null : prev,
                                  )
                                }
                              />
                            );
                          })}
                        </div>
                      ))}
                    </div>
                    <div className="hidden min-w-[200px] flex-1 text-xs text-slate-200 sm:block">
                      {hoveredDayKey && activeHistory ? (
                        <div className="space-y-1.5">
                          <p className="font-semibold">
                            {hoveredDayKey} · {activeHistory.totalSets} set
                            {activeHistory.totalSets === 1 ? "" : "s"}
                          </p>
                          {activeHistory.sessions.length === 0 ? (
                            <p className="text-slate-400">
                              Legacy entry (no preset details).
                            </p>
                          ) : (
                            <ul className="space-y-0.5">
                              {activeHistory.sessions.map((session) => (
                                <li key={session.id}>
                                  <span className="font-medium">
                                    {session.presetName}
                                  </span>
                                  {": "}
                                  {session.setsCompleted} set
                                  {session.setsCompleted === 1 ? "" : "s"} ·{" "}
                                  {session.exercisesPerSet} move
                                  {session.exercisesPerSet === 1 ? "" : "s"}/set
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ) : (
                        <p className="text-slate-400">
                          Hover over a day square to see how many sets you did
                          and which preset you used.
                        </p>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="space-y-3">
              <h3 className="text-lg font-semibold">Interval templates</h3>
              <p className="text-xs text-slate-400">
                Click a template to prefill work / rest times and set count.
                You can still tweak everything afterward.
              </p>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {INTERVAL_TEMPLATES.map((template) => (
                  <button
                    key={template.id}
                    type="button"
                    onClick={() => applyIntervalTemplate(template)}
                    className="rounded-2xl border border-white/10 bg-slate-900/60 p-3 text-left text-xs text-slate-200 transition hover:border-cyan-400 hover:bg-slate-900"
                  >
                    <p className="font-semibold">{template.label}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {template.description}
                    </p>
                    <p className="mt-1 text-[11px] text-cyan-300">
                      {template.bestFor}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-semibold">Rest & sets</h3>
              <p className="text-sm text-slate-400">
                Between-move rest and how many times to loop the full set.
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
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-400">
                    Sets
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <button
                      type="button"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-sm text-slate-200 hover:border-white/40"
                      onClick={() =>
                        setTotalSets((prev) =>
                          Math.max(currentSet, Math.min(20, prev - 1)),
                        )
                      }
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={totalSets}
                      onChange={(event) => {
                        const raw = Number(event.target.value) || 1;
                        const next = Math.max(currentSet, Math.min(20, raw));
                        setTotalSets(next);
                      }}
                      className="w-full rounded-2xl border border-white/10 bg-slate-900/60 px-3 py-2 text-white outline-none focus:border-cyan-400"
                    />
                    <button
                      type="button"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-sm text-slate-200 hover:border-white/40"
                      onClick={() =>
                        setTotalSets((prev) => Math.min(20, prev + 1))
                      }
                    >
                      +
                    </button>
                  </div>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-400">
                    Rest between sets
                  </p>
                  <input
                    type="number"
                    min={0}
                    max={600}
                    value={betweenSetRestDuration}
                    onChange={(event) =>
                      setBetweenSetRestDuration(
                        Math.max(0, Number(event.target.value) || 0),
                      )
                    }
                    className="mt-1 w-full rounded-2xl border border-white/10 bg-slate-900/60 px-3 py-2 text-white outline-none focus:border-cyan-400"
                  />
                </div>
              </div>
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

            <div className="space-y-3">
              <h3 className="text-lg font-semibold">Save / load workouts</h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Routine name"
                  value={routineName}
                  onChange={(event) => setRoutineName(event.target.value)}
                  className="flex-1 rounded-2xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
                />
                <button
                  type="button"
                  onClick={handleSaveWorkout}
                  className="rounded-2xl border border-emerald-500/60 px-4 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-emerald-200 transition hover:bg-emerald-500/10"
                >
                  Save
                </button>
              </div>
              {savedWorkouts.length > 0 && (
                <ul className="space-y-2 text-xs text-slate-300">
                  {savedWorkouts.map((workout) => (
                    <li
                      key={workout.id}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2"
                    >
                      <div className="space-y-0.5">
                        <p className="font-semibold">{workout.name}</p>
                        <p className="text-[11px] text-slate-400">
                          {workout.exercises.length} moves · {workout.totalSets}{" "}
                          sets
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleLoadWorkout(workout)}
                        className="text-[10px] uppercase tracking-[0.25em] text-cyan-200 hover:text-cyan-100"
                      >
                        Load
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
