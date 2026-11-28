// Small building blocks in the Figma style: cards, buttons, status badges, chips, selects,
// progress bars. Plain Tailwind on the theme tokens in app/globals.css.
import type { ButtonHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react"

export function Card({ title, subtitle, action, children, className = "" }: { title?: ReactNode; subtitle?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg border border-border bg-card ${className}`}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-4 px-5 pt-4">
          <div>
            {title && <h2 className="text-base font-semibold">{title}</h2>}
            {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  )
}

type Variant = "primary" | "secondary" | "danger" | "ghost"
const VARIANTS: Record<Variant, string> = {
  primary: "bg-primary text-primary-foreground hover:opacity-90",
  secondary: "border border-border bg-card text-foreground hover:bg-muted",
  danger: "bg-destructive text-white hover:opacity-90",
  ghost: "text-primary-text hover:underline",
}

export function Button({ variant = "secondary", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
    />
  )
}

const STATUS_STYLE: Record<string, string> = {
  Draft: "bg-muted text-muted-foreground",
  Submitted: "bg-accent-tint text-warning",
  Rejected: "bg-highlight-tint text-destructive",
  Approved: "bg-secondary text-primary-text",
  Running: "bg-[#e6f4ec] text-success",
  Paused: "bg-highlight-tint text-highlight",
  Completed: "bg-[#e6f4ec] text-success",
  Cancelled: "bg-muted text-muted-foreground",
}

export function StatusBadge({ status, label }: { status: string; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[status] ?? "bg-muted"}`}>
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  )
}

export function Chip({ active, count, children, onClick }: { active: boolean; count?: number; children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm ${active ? "border-foreground bg-foreground text-white" : "border-border bg-card"}`}
    >
      {children}
      {count !== undefined && (
        <span className={`rounded-full px-1.5 text-xs ${active ? "bg-highlight text-white" : "bg-muted text-muted-foreground"}`}>{count}</span>
      )}
    </button>
  )
}

export function LabelledSelect({ label, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return (
    <label className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <select {...props} className="bg-transparent font-medium outline-none">
        {children}
      </select>
    </label>
  )
}

export function Bar({ value, max, color = "bg-chart-1" }: { value: number; max: number; color?: string }) {
  const width = max > 0 ? Math.max(value > 0 ? 1.5 : 0, Math.min(100, (value / max) * 100)) : 0
  return (
    <div className="h-2 w-full rounded-full bg-muted">
      <div className={`h-2 rounded-full ${color}`} style={{ width: `${width}%` }} />
    </div>
  )
}

export function Field({ label, hint, children }: { label: ReactNode; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </label>
  )
}

export const inputClass = "w-full rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null
  return <p role="alert" className="rounded-md bg-highlight-tint px-3 py-2 text-sm text-destructive">{message}</p>
}
