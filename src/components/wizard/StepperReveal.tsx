import { useEffect, useRef, useState } from "preact/hooks";

export const REVEAL_STEPS: readonly string[] = [
  "Structuring your profile",
  "Generating your monogram identity",
  "Applying your theme",
  "Rendering your live preview",
];

export interface StepperRevealProps {
  onDone?: () => void;
}

/**
 * Deterministic ~1.5s stepped reveal between wizard submit and the
 * pre-signup preview. Honors `prefers-reduced-motion` by completing
 * immediately.
 */
export function StepperReveal({ onDone }: StepperRevealProps) {
  const [activeStep, setActiveStep] = useState(0);
  const doneRef = useRef(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const finish = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      onDoneRef.current?.();
    };

    const reduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced) {
      setActiveStep(REVEAL_STEPS.length);
      const t = setTimeout(finish, 50);
      return () => clearTimeout(t);
    }

    const timers: ReturnType<typeof setTimeout>[] = [];
    REVEAL_STEPS.forEach((_, i) => {
      timers.push(setTimeout(() => setActiveStep(i + 1), 375 * (i + 1)));
    });
    timers.push(setTimeout(finish, 375 * REVEAL_STEPS.length + 150));
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <div class="mx-auto w-full max-w-md px-6 py-20 text-center" role="status" aria-live="polite">
      <p class="text-sm font-semibold tracking-wide text-slate-500 uppercase">Building your portfolio</p>
      <ol class="mt-8 space-y-4 text-left">
        {REVEAL_STEPS.map((label, i) => {
          const done = activeStep > i;
          const active = activeStep === i;
          return (
            <li
              key={label}
              class={`flex items-center gap-3 rounded-xl border px-4 py-3 transition-opacity duration-300 ${
                done
                  ? "border-slate-900 bg-slate-900 text-white"
                  : active
                    ? "border-slate-300 bg-white text-slate-900"
                    : "border-slate-200 bg-white text-slate-400"
              }`}
              aria-current={active ? "step" : undefined}
            >
              <span
                aria-hidden="true"
                class={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${
                  done ? "bg-white text-slate-900" : "bg-slate-100 text-slate-500"
                }`}
              >
                {done ? "✓" : i + 1}
              </span>
              <span class="font-medium">{label}</span>
            </li>
          );
        })}
      </ol>
      <p class="mt-6 text-xs text-slate-400">
        <a href="/preview" class="underline hover:text-slate-600">Open preview directly →</a>
      </p>
    </div>
  );
}
