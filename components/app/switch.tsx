"use client";

/** On or off, saved the moment it's pressed. */
export function Switch({ on, onChange, label, disabled = false }: { on: boolean; onChange: (on: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={`relative h-[22px] w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-75 disabled:opacity-60 ${on ? "bg-brand" : "bg-control"}`}
    >
      <span className={`absolute top-[3px] size-4 rounded-full transition-[left] duration-75 ${on ? "left-[17px] bg-on-brand" : "left-[3px] bg-white"}`} />
    </button>
  );
}
