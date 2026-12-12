"use client";

import clsx, { type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { AlertCircle, CheckCircle2, Info, X, type LucideIcon } from "lucide-react";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes
} from "react";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/* ------------------------------- 徽标 ------------------------------- */

export type Tone = "slate" | "blue" | "green" | "amber" | "rose" | "violet" | "cyan";

const toneClass: Record<Tone, string> = {
  slate: "bg-[#f2f4f7] text-[#475467] border-[#e4e7ec]",
  blue: "bg-[#eff4ff] text-[#175cd3] border-[#d1e0ff]",
  green: "bg-[#ecfdf3] text-[#027a48] border-[#d1fadf]",
  amber: "bg-[#fffaeb] text-[#b54708] border-[#fef0c7]",
  rose: "bg-[#fef3f2] text-[#b42318] border-[#fee4e2]",
  violet: "bg-[#f4f3ff] text-[#5925dc] border-[#ebe9fe]",
  cyan: "bg-[#ecfdff] text-[#0e7090] border-[#cff9fe]"
};

export function Badge({
  tone = "slate",
  children,
  className,
  dot
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-[12px] font-medium leading-5",
        toneClass[tone],
        className
      )}
    >
      {dot ? <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" /> : null}
      {children}
    </span>
  );
}

/* ------------------------------- 按钮 ------------------------------- */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "subtle";
  size?: "sm" | "md";
  icon?: LucideIcon;
  loading?: boolean;
};

export function Button({
  variant = "secondary",
  size = "md",
  icon: Icon,
  loading,
  className,
  children,
  disabled,
  ...rest
}: ButtonProps) {
  const variants = {
    primary: "bg-[#1d4ed8] text-white hover:bg-[#1e40af] border border-transparent",
    secondary: "bg-white text-ink border border-line hover:bg-[#f9fafb]",
    ghost: "text-muted hover:text-ink hover:bg-[#f2f4f7] border border-transparent",
    danger: "bg-[#d92d20] text-white hover:bg-[#b42318] border border-transparent",
    subtle: "bg-[#eff4ff] text-[#175cd3] border border-[#d1e0ff] hover:bg-[#dfe8ff]"
  } as const;
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "h-8 px-3 text-[13px]" : "h-9 px-4 text-[13px]",
        variants[variant],
        className
      )}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" /> : Icon ? <Icon className="h-4 w-4" /> : null}
      {children}
    </button>
  );
}

/* ------------------------------- 表单 ------------------------------- */

const fieldBase =
  "w-full rounded-lg border border-line bg-white px-3 text-[13px] text-ink placeholder:text-[#98a2b3] outline-none transition focus:border-[#84adff] focus:ring-2 focus:ring-[#dbe6ff] disabled:bg-[#f8fafc] disabled:text-[#98a2b3]";

export function Field({ label, hint, error, children, className }: { label?: ReactNode; hint?: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("flex flex-col gap-1.5", className)}>
      {label ? <span className="text-[12px] font-medium text-[#475467]">{label}</span> : null}
      {children}
      {error ? <span className="text-[12px] text-[#b42318]">{error}</span> : hint ? <span className="text-[12px] text-[#98a2b3]">{hint}</span> : null}
    </label>
  );
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldBase, "h-9", className)} {...rest} />;
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(fieldBase, "h-9 appearance-none bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20width=%2212%22%20height=%2212%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22%23667085%22%20stroke-width=%222%22%3E%3Cpath%20d=%22m6%209%206%206%206-6%22/%3E%3C/svg%3E')] bg-[right_10px_center] bg-no-repeat pr-8", className)} {...rest}>
      {children}
    </select>
  );
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldBase, "min-h-[88px] py-2 leading-6", className)} {...rest} />;
}

/* ------------------------------- 容器 ------------------------------- */

export function Card({
  title,
  desc,
  action,
  children,
  className,
  bodyClassName,
  flush
}: {
  title?: ReactNode;
  desc?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  flush?: boolean;
}) {
  return (
    <section className={cn("card-shadow rounded-xl border border-line bg-white", className)}>
      {title ? (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[#f0f2f7] px-5 py-4">
          <div>
            <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
            {desc ? <p className="mt-0.5 text-[12px] text-muted">{desc}</p> : null}
          </div>
          {action ? <div className="flex flex-wrap items-center gap-2">{action}</div> : null}
        </header>
      ) : null}
      <div className={cn(flush ? "" : "p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

export function Stat({
  label,
  value,
  hint,
  icon: Icon,
  tone = "blue"
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: LucideIcon;
  tone?: Tone;
}) {
  const iconTone: Record<Tone, string> = {
    slate: "bg-[#f2f4f7] text-[#475467]",
    blue: "bg-[#eff4ff] text-[#175cd3]",
    green: "bg-[#ecfdf3] text-[#027a48]",
    amber: "bg-[#fffaeb] text-[#b54708]",
    rose: "bg-[#fef3f2] text-[#b42318]",
    violet: "bg-[#f4f3ff] text-[#5925dc]",
    cyan: "bg-[#ecfdff] text-[#0e7090]"
  };
  return (
    <div className="card-shadow animate-fade-up rounded-xl border border-line bg-white px-5 py-4">
      <div className="flex items-start justify-between">
        <span className="text-[12px] text-muted">{label}</span>
        <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg", iconTone[tone])}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-2 text-[24px] font-semibold leading-tight tracking-tight text-ink">{value}</div>
      {hint ? <div className="mt-1 text-[12px] text-[#98a2b3]">{hint}</div> : null}
    </div>
  );
}

export function Progress({ value, tone = "blue", label }: { value: number; tone?: "blue" | "green" | "amber" | "rose"; label?: string }) {
  const colors = { blue: "bg-[#2e6bff]", green: "bg-[#12b76a]", amber: "bg-[#f79009]", rose: "bg-[#f04438]" };
  return (
    <div>
      {label ? (
        <div className="mb-1 flex items-center justify-between text-[12px] text-muted">
          <span>{label}</span>
          <span className="font-medium text-ink">{Math.round(value)}%</span>
        </div>
      ) : null}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#eff1f6]">
        <div className={cn("h-full rounded-full transition-all", colors[tone])} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
      </div>
    </div>
  );
}

export function Empty({ title, desc, action, icon: Icon = Info }: { title: string; desc?: string; action?: ReactNode; icon?: LucideIcon }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f2f4f7] text-[#667085]">
        <Icon className="h-5 w-5" />
      </span>
      <p className="text-[14px] font-medium text-ink">{title}</p>
      {desc ? <p className="max-w-md text-[12px] leading-5 text-muted">{desc}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

/* ------------------------------- 弹层 ------------------------------- */

export function Modal({
  open,
  onClose,
  title,
  desc,
  children,
  footer,
  width = "max-w-[560px]"
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  desc?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-[#0b1220]/45 animate-fade-in" onClick={onClose} />
      <div className={cn("animate-fade-up relative z-10 w-full rounded-xl border border-line bg-white shadow-panel", width)}>
        <div className="flex items-start justify-between gap-4 border-b border-[#f0f2f7] px-5 py-4">
          <div>
            <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
            {desc ? <p className="mt-0.5 text-[12px] text-muted">{desc}</p> : null}
          </div>
          <button className="rounded-md p-1 text-[#98a2b3] transition hover:bg-[#f2f4f7] hover:text-ink" onClick={onClose} aria-label="关闭">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-5 py-4">{children}</div>
        {footer ? <div className="flex items-center justify-end gap-2 border-t border-[#f0f2f7] px-5 py-3">{footer}</div> : null}
      </div>
    </div>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  desc,
  children,
  footer,
  width = "w-[540px]"
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  desc?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="absolute inset-0 bg-[#0b1220]/40 animate-fade-in" onClick={onClose} />
      <div className={cn("animate-slide-left relative z-10 ml-auto flex h-full flex-col overflow-hidden border-l border-line bg-white drawer-shadow", width)}>
        <div className="flex items-start justify-between gap-4 border-b border-[#f0f2f7] px-5 py-4">
          <div>
            <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
            {desc ? <p className="mt-0.5 text-[12px] text-muted">{desc}</p> : null}
          </div>
          <button className="rounded-md p-1 text-[#98a2b3] transition hover:bg-[#f2f4f7] hover:text-ink" onClick={onClose} aria-label="关闭">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer ? <div className="flex items-center justify-end gap-2 border-t border-[#f0f2f7] px-5 py-3">{footer}</div> : null}
      </div>
    </div>
  );
}

/* ------------------------------- 表格 ------------------------------- */

export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return <th className={cn("whitespace-nowrap px-4 py-2.5 text-left text-[12px] font-medium text-[#667085]", className)}>{children}</th>;
}

export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cn("px-4 py-3 align-middle text-[13px] text-[#344054]", className)}>{children}</td>;
}

export function Tabs<T extends string>({ items, value, onChange }: { items: { value: T; label: ReactNode; count?: number }[]; value: T; onChange: (value: T) => void }) {
  return (
    <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-line bg-white p-1">
      {items.map((item) => (
        <button
          key={item.value}
          onClick={() => onChange(item.value)}
          className={cn(
            "rounded-md px-3 py-1.5 text-[12px] font-medium transition",
            value === item.value ? "bg-[#eff4ff] text-[#175cd3]" : "text-muted hover:bg-[#f7f9fc] hover:text-ink"
          )}
        >
          {item.label}
          {item.count !== undefined ? <span className={cn("ml-1", value === item.value ? "text-[#175cd3]" : "text-[#98a2b3]")}>{item.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Avatar({ name, size = 36, tone }: { name: string; size?: number; tone?: string }) {
  const palette = ["#175cd3", "#027a48", "#b54708", "#5925dc", "#0e7090", "#b42318"];
  const hash = [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, background: tone || palette[hash % palette.length], fontSize: size / 2.9 }}
    >
      {name.slice(-2)}
    </span>
  );
}

/* ------------------------------- 轻提示 ------------------------------- */

type ToastItem = { id: number; tone: Tone; title: string; desc?: string };
const ToastContext = createContext<{ push: (tone: Tone, title: string, desc?: string) => void }>({ push: () => {} });

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = (tone: Tone, title: string, desc?: string) => {
    const id = Date.now() + Math.random();
    setItems((prev) => [...prev, { id, tone, title, desc }]);
    setTimeout(() => setItems((prev) => prev.filter((item) => item.id !== id)), 4200);
  };
  const value = useMemo(() => ({ push }), []);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed bottom-6 right-6 z-[60] flex w-[320px] flex-col gap-2">
        {items.map((item) => {
          const icons = { green: CheckCircle2, rose: AlertCircle, amber: AlertCircle, blue: Info, slate: Info, violet: Info, cyan: Info };
          const Icon = icons[item.tone];
          return (
            <div key={item.id} className={cn("animate-fade-up flex gap-2.5 rounded-lg border bg-white px-4 py-3 shadow-panel", toneClass[item.tone])}>
              <Icon className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="min-w-0">
                <p className="text-[13px] font-medium">{item.title}</p>
                {item.desc ? <p className="mt-0.5 break-words text-[12px] opacity-80">{item.desc}</p> : null}
              </div>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

