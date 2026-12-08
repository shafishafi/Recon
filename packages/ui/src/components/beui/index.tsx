import React from "react";
import { motion } from "motion/react";

type Variant = "default" | "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

const BUTTON_VARIANTS: Record<Variant, string> = {
  default:
    "bg-zinc-800 text-zinc-100 hover:bg-zinc-700 border border-zinc-700/80",
  primary:
    "bg-indigo-600 text-white hover:bg-indigo-500 border border-indigo-400/30 shadow-lg shadow-indigo-950/50",
  secondary:
    "bg-zinc-900 text-zinc-200 hover:bg-zinc-800 border border-zinc-800",
  ghost: "bg-transparent text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60",
  danger:
    "bg-rose-600/20 text-rose-300 hover:bg-rose-600/30 border border-rose-500/30",
};

const BUTTON_SIZES: Record<Size, string> = {
  sm: "h-7 px-2.5 text-xs rounded-md gap-1.5",
  md: "h-9 px-3.5 text-sm rounded-lg gap-2",
  lg: "h-10 px-4 text-sm rounded-lg gap-2",
};

export function Button({
  variant = "default",
  size = "md",
  className = "",
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <motion.button
      whileHover={disabled ? undefined : { y: -1 }}
      whileTap={disabled ? undefined : { scale: 0.985 }}
      transition={{ duration: 0.14 }}
      disabled={disabled}
      className={`inline-flex items-center justify-center font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`}
      {...(props as React.ComponentProps<typeof motion.button>)}
    >
      {children}
    </motion.button>
  );
}

type BadgeTone =
  | "neutral"
  | "aligned"
  | "friction"
  | "blocked"
  | "info"
  | "purple";

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: "bg-zinc-800/90 text-zinc-300 border-zinc-700/80",
  aligned: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  friction: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  blocked: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  info: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  purple: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
};

export function Badge({
  tone = "neutral",
  className = "",
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium tracking-wide ${BADGE_TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Card({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-xl border border-zinc-800/90 bg-zinc-900/70 backdrop-blur-sm shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-3 border-b border-zinc-800/80 px-4 py-3 ${className}`}
    >
      {children}
    </div>
  );
}

export function CardTitle({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <h3 className={`text-sm font-semibold text-zinc-100 ${className}`}>
      {children}
    </h3>
  );
}

export function CardContent({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={`p-4 ${className}`}>{children}</div>;
}

export function Heading({
  level = 1,
  className = "",
  children,
}: {
  level?: 1 | 2 | 3;
  className?: string;
  children: React.ReactNode;
}) {
  if (level === 1) {
    return (
      <h1
        className={`text-lg font-semibold tracking-tight text-zinc-50 ${className}`}
      >
        {children}
      </h1>
    );
  }
  if (level === 2) {
    return (
      <h2
        className={`text-sm font-semibold tracking-tight text-zinc-100 ${className}`}
      >
        {children}
      </h2>
    );
  }
  return (
    <h3 className={`text-xs font-semibold uppercase tracking-wider text-zinc-400 ${className}`}>
      {children}
    </h3>
  );
}

export function Text({
  muted = false,
  className = "",
  children,
}: {
  muted?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <p
      className={`text-sm leading-relaxed ${muted ? "text-zinc-400" : "text-zinc-200"} ${className}`}
    >
      {children}
    </p>
  );
}

export function Panel({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-3.5 ${className}`}
    >
      {children}
    </div>
  );
}
