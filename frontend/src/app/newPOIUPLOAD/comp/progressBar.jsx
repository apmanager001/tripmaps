import { Check } from "lucide-react";

const steps = [
  { label: "Add photos", hint: "We read location & date" },
  { label: "Organize places", hint: "Auto-grouped for you" },
  { label: "Publish", hint: "Name & share" },
];

const ProgressBar = ({ step, onStepClick }) => (
  <ol className="flex items-center gap-2 md:gap-3 w-full md:w-auto" aria-label="Progress">
    {steps.map((s, idx) => {
      const n = idx + 1;
      const done = n < step;
      const current = n === step;
      return (
        <li key={s.label} className="flex items-center gap-2 md:gap-3 flex-1 md:flex-none min-w-0">
          <button
            type="button"
            onClick={() => onStepClick?.(n)}
            disabled={!done}
            aria-current={current ? "step" : undefined}
            className={`flex items-center gap-2.5 min-w-0 text-left ${done ? "cursor-pointer" : "cursor-default"}`}
          >
            <span
              className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-sm font-semibold transition-colors ${
                done
                  ? "bg-primary text-primary-content"
                  : current
                  ? "bg-primary/15 text-primary ring-2 ring-primary"
                  : "bg-base-200 text-base-content/50"
              }`}
            >
              {done ? <Check size={16} /> : n}
            </span>
            <span className="hidden sm:block min-w-0">
              <span className={`block text-sm font-medium truncate ${current ? "" : "text-base-content/60"}`}>{s.label}</span>
              <span className="block text-xs text-base-content/50 truncate">{s.hint}</span>
            </span>
          </button>
          {idx < steps.length - 1 && (
            <span className={`h-px flex-1 md:w-10 ${done ? "bg-primary" : "bg-base-300"}`} aria-hidden />
          )}
        </li>
      );
    })}
  </ol>
);
export default ProgressBar;
