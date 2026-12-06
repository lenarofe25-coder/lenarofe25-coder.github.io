"use client";
import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "accent" | "soft" | "ghost" | "outline" | "danger";
type Size = "sm" | "md" | "lg" | "icon";

const variants: Record<Variant, string> = {
  primary: "bg-cocoa text-cream shadow-[0_8px_20px_-10px_rgb(112_93_76/.7)] hover:bg-ink",
  accent: "bg-[var(--accent)] text-ink shadow-[0_8px_20px_-12px_var(--accent-deep)] hover:brightness-[.97]",
  soft: "bg-[var(--accent-soft)] text-[var(--accent-ink)] hover:brightness-[.98]",
  ghost: "bg-transparent text-cocoa hover:bg-beige/70",
  outline: "border border-line bg-paper text-cocoa hover:bg-cream",
  danger: "bg-[#B95C5C] text-white hover:bg-[#a54f4f]",
};
const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-[13px] rounded-full gap-1.5",
  md: "h-11 px-5 text-sm rounded-full gap-2",
  lg: "h-14 px-7 text-[15px] rounded-full gap-2.5",
  icon: "h-11 w-11 rounded-full",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", className, type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        "tap inline-flex shrink-0 select-none items-center justify-center font-semibold tracking-[-0.005em] disabled:pointer-events-none disabled:opacity-45",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
});

export function IconButton({ label, className, ...props }: ButtonProps & { label: string }) {
  return <Button variant="ghost" size="icon" aria-label={label} title={label} className={cn("text-cocoa", className)} {...props} />;
}
