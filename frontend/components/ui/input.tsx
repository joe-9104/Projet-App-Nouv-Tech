import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes, type LabelHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const field =
  "w-full rounded-md border border-line bg-surface px-3 text-sm text-fg shadow-xs placeholder:text-fg-3 transition-[border-color,box-shadow] duration-150 hover:border-[#d2d2ce] focus-visible:border-champagne focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gold/20 disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-fg-3 aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/10 read-only:bg-surface-2";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  leading?: ReactNode;
  trailing?: ReactNode;
  wrapperClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, leading, trailing, wrapperClassName, type = "text", ...props },
  ref,
) {
  if (!leading && !trailing) {
    return <input ref={ref} type={type} className={cn(field, "h-10", className)} {...props} />;
  }
  return (
    <div className={cn("relative", wrapperClassName)}>
      {leading && <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-fg-3 [&_svg]:size-4">{leading}</span>}
      <input
        ref={ref}
        type={type}
        className={cn(field, "h-10", leading && "pl-9", trailing && "pr-10", className)}
        {...props}
      />
      {trailing && <span className="absolute inset-y-0 right-1 flex items-center">{trailing}</span>}
    </div>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { className, ...props },
  ref,
) {
  return <textarea ref={ref} className={cn(field, "min-h-20 resize-none py-2.5", className)} {...props} />;
});

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("text-[13px] font-medium text-fg", className)} {...props} />;
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
  action,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between">
        <Label htmlFor={htmlFor}>{label}</Label>
        {action}
      </div>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-xs text-danger-ink">
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="text-xs text-fg-2">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
