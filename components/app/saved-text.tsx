"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/app/icon";
import { input } from "@/components/app/ui";

/**
 * A setting you type. It saves by itself: when you press Enter or leave the field. `save` answers
 * with the value that was kept, or throws with what went wrong.
 */
export function SavedText({
  label,
  value: first,
  placeholder,
  max,
  required = false,
  save,
}: {
  label: string;
  value: string;
  placeholder?: string;
  max: number;
  required?: boolean;
  save: (value: string) => Promise<string>;
}) {
  const [value, setValue] = useState(first);
  const [saved, setSaved] = useState(first);
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState("");
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function keep() {
    const next = value.replace(/\s+/g, " ").trim();
    if (next === saved || state === "saving") return setValue(next || (required ? saved : ""));
    if (!next && required) return setValue(saved);
    setState("saving");
    setError("");
    try {
      const kept = await save(next);
      setSaved(kept);
      setValue(kept);
      setState("saved");
      timer.current = window.setTimeout(() => setState("idle"), 2000);
    } catch (err) {
      setError((err as Error).message);
      setState("idle");
    }
  }

  return (
    <span className="block w-full sm:w-[280px]">
      <span className="relative block">
        <input
          value={value}
          maxLength={max}
          placeholder={placeholder}
          aria-label={label}
          aria-invalid={error ? true : undefined}
          onChange={(e) => setValue(e.target.value)}
          onBlur={keep}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape" && value !== saved) {
              e.stopPropagation();
              setValue(saved);
            }
          }}
          className={input(state !== "idle" ? "pr-20!" : "")}
        />
        <span role="status" className="pointer-events-none absolute inset-y-0 right-3 flex items-center gap-1 text-small text-muted">
          {state === "saving" && "Saving…"}
          {state === "saved" && (
            <>
              <Icon name="check" size={14} className="text-success" />
              Saved
            </>
          )}
        </span>
      </span>
      {error && (
        <span role="alert" className="mt-1.5 block text-small text-danger">
          {error}
        </span>
      )}
    </span>
  );
}
