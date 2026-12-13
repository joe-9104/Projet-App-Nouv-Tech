"use client";

import { useState, forwardRef, type InputHTMLAttributes } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { checkPassword } from "./schemas";

export interface PasswordInputProps extends InputHTMLAttributes<HTMLInputElement> {
  onVisibilityChange?: (visible: boolean) => void;
}

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(function PasswordInput(
  { className, onVisibilityChange, ...props },
  ref,
) {
  const [show, setShow] = useState(false);

  function toggleVisibility() {
    const next = !show;
    setShow(next);
    onVisibilityChange?.(next);
  }

  return (
    <Input
      ref={ref}
      type={show ? "text" : "password"}
      leading={<Lock />}
      className={className}
      trailing={
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={toggleVisibility}
          aria-label={show ? "Hide password" : "Show password"}
          aria-pressed={show}
          className="flex size-8 items-center justify-center rounded-md text-fg-3 transition-colors duration-150 hover:bg-surface-2 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={show ? "hide" : "show"}
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ duration: 0.14 }}
              className="flex items-center justify-center"
            >
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </motion.span>
          </AnimatePresence>
        </button>
      }
      {...props}
    />
  );
});

const BAR_COLORS = ["", "bg-danger", "bg-warning", "bg-gold", "bg-success"];

export function PasswordStrength({ value }: { value: string }) {
  const { score, label, rules } = checkPassword(value);
  if (!value) return null;
  return (
    <div className="space-y-2.5 pt-0.5" aria-live="polite">
      <div className="flex items-center gap-3">
        <div className="flex flex-1 gap-1.5" aria-hidden>
          {[1, 2, 3, 4].map((i) => (
            <span key={i} className={cn("h-1 flex-1 rounded-full bg-line transition-colors duration-300", i <= score && BAR_COLORS[score])} />
          ))}
        </div>
        <span className="w-12 text-right text-xs font-medium text-fg-2">{label}</span>
      </div>
      <ul className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
        {rules.map((r) => (
          <li key={r.id} className={cn("flex items-center gap-1.5 text-xs transition-colors", r.ok ? "text-success" : "text-fg-3")}>
            <span className={cn("size-1.5 rounded-full transition-colors", r.ok ? "bg-success" : "bg-line")} aria-hidden />
            {r.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
