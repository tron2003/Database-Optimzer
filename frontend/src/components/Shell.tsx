"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { CommandPalette } from "./CommandPalette";
import { Icon, LogoMark, type IconName } from "./Icons";
import { useConnection } from "./Providers";
import { relativeTime } from "@/lib/format";
import { setTheme, themeIds, themes, useTheme } from "@/lib/theme";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Overview", icon: "overview" },
  { href: "/queries", label: "Queries", icon: "queries" },
  { href: "/schema", label: "Schema", icon: "schema" },
  { href: "/suggestions", label: "Suggestions", icon: "suggestions" },
  { href: "/chat", label: "Console", icon: "console" },
  { href: "/connections", label: "Connections", icon: "connections" },
];

/** A dot that pulses outward while data is arriving. */
export function LiveDot({ tone }: { tone: "live" | "warn" | "error" | "idle" }) {
  const color = {
    live: "bg-sev-ok",
    warn: "bg-sev-high",
    error: "bg-sev-critical",
    idle: "bg-mist-500",
  }[tone];
  return (
    <span className="relative flex h-2 w-2" aria-hidden>
      {tone === "live" && (
        <span className={`absolute inset-0 animate-pulse-ring rounded-full ${color}`} />
      )}
      <span className={`relative h-2 w-2 rounded-full ${color}`} />
    </span>
  );
}

function ThemePicker() {
  const theme = useTheme();
  return (
    <div className="theme-picker" role="group" aria-label="Choose theme">
      {themeIds.map(id => (
        <button key={id} type="button" aria-pressed={id === theme} onClick={() => setTheme(id)}
          aria-label={themes[id].name + " theme"} title={themes[id].name + " theme"}>
          <span className="swatch" data-swatch={id} />
          <span>{themes[id].name}</span>
        </button>
      ))}
    </div>
  );
}

/** The current database, as a chip with a live status dot. */
function ConnectionChip() {
  const { connections, connectionId, setConnectionId, current } = useConnection();

  if (connections.length === 0) {
    return (
      <Link href="/connections" className="btn-primary h-9">
        Add a database
      </Link>
    );
  }

  const tone = current?.last_error ? "error" : current?.collector_running ? "live" : "idle";

  return (
    <label
      className="relative flex h-10 items-center gap-2 rounded-xl border border-ink-700 bg-ink-900 pl-3 pr-2 text-xs font-semibold text-mist-100"
      title={
        current?.last_error
          ? `Collector error: ${current.last_error}`
          : current
            ? `Polled ${relativeTime(current.last_polled_at)}`
            : undefined
      }
    >
      <LiveDot tone={tone} />
      <span className="sr-only">Database</span>
      <select
        value={connectionId ?? ""}
        onChange={(e) => setConnectionId(e.target.value)}
        className="max-w-[37vw] sm:max-w-[16rem] cursor-pointer appearance-none truncate bg-transparent pr-5 text-xs font-semibold text-mist-100 focus:outline-none"
      >
        {connections.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <svg viewBox="0 0 12 12" className="pointer-events-none absolute right-3 h-2.5 w-2.5 text-mist-400" aria-hidden>
        <path d="M2.5 4.5L6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </label>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [palette, setPalette] = useState(false);
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-accent-ink"
      >
        Skip to content
      </a>

      <aside className="sidebar">
        <Link href="/" className="brand" aria-label="Database Optimizer home">
          <LogoMark className="h-10 w-10" />
          <span>Database<br />Optimizer</span>
        </Link>
        <p className="rail-label">Workspace</p>
        <nav aria-label="Main" className="workspace-nav">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} aria-current={isActive(item.href) ? "page" : undefined}>
              <Icon name={item.icon} className="h-[19px] w-[19px]" />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto">
          <p className="rail-label">Appearance</p>
          <ThemePicker />
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <Link href="/" aria-label="Home" className="compact-logo"><LogoMark /></Link>
          <ConnectionChip />
          <div className="ml-auto flex items-center gap-2">
            <button type="button" onClick={() => setPalette(true)} className="search-control"
              aria-label="Open command palette">
              <Icon name="search" className="h-4 w-4" />
              <span className="hidden sm:block">Search</span>
              <kbd className="hidden sm:block">Ctrl K</kbd>
            </button>
            <Link href="/help" aria-label="How it works" title="How it works" className="help-control">
              <Icon name="help" className="h-5 w-5" />
            </Link>
          </div>
        </header>
        <main id="main" className="mx-auto max-w-[1520px] pb-16">
          {children}
        </main>
      </div>
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-20 text-center">
      <LogoMark className="mb-2 h-14 w-14" />
      <h2 className="text-xl font-semibold text-mist-100">{title}</h2>
      <p className="max-w-md text-sm leading-relaxed text-mist-400">{body}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-2xl bg-sev-critical/[0.08] px-4 py-3 ring-1 ring-inset ring-sev-critical/25"
    >
      <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0 text-sev-critical" />
      <p className="text-xs leading-relaxed text-sev-critical">{message}</p>
    </div>
  );
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex items-center gap-2.5 px-1 py-6 text-xs text-mist-400" role="status">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink-600 border-t-accent" />
      {label}…
    </div>
  );
}

export function SectionTitle({
  title,
  hint,
  right,
}: {
  title: ReactNode;
  hint?: string;
  right?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-lg font-semibold text-mist-100">{title}</h2>
        {hint && <p className="mt-1 max-w-prose text-xs text-mist-400">{hint}</p>}
      </div>
      {right}
    </div>
  );
}

/** Page title block used at the top of every page. */
export function PageHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-semibold text-mist-100">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-sm text-mist-400">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}
