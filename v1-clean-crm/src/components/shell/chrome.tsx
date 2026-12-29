"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, useTransition } from "react";
import { Bell, BookOpen, ChartNoAxesColumn, Ellipsis, House, Inbox, LogOut, User, X } from "lucide-react";
import { markNotificationsRead } from "@/app/actions/notifications";
import { logout } from "@/app/actions/auth";
import { cn } from "@/lib/utils";

type Notification = {
  id: string;
  title: string;
  body: string;
  read: boolean;
  related_booking_id: string | null;
  created_at: string;
};

const nav = [
  { href: "/home", label: "Home", icon: House },
  { href: "/bookings", label: "Bookings", icon: BookOpen },
  { href: "/queue", label: "My Queue", icon: Inbox },
  { href: "/reports", label: "Reports", icon: ChartNoAxesColumn },
  { href: "/admin", label: "Admin", icon: Ellipsis },
  { href: "/profile", label: "Profile", icon: User },
];

function BranchSelect({ branches }: { branches: string[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const selected = searchParams.get("branch") ?? "";

  function onChange(event: React.ChangeEvent<HTMLSelectElement>) {
    const value = event.target.value;
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set("branch", value);
    else params.delete("branch");
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  }

  return (
    <label className="flex min-w-0 items-center gap-1.5">
      <span className="hidden text-[10px] font-bold uppercase tracking-wide text-muted sm:inline">Branch</span>
      <select aria-label="Branch" value={selected} onChange={onChange}
        className="max-w-[168px] cursor-pointer rounded-md border border-line bg-surface px-2 py-1 text-[12px] font-semibold text-heading outline-none hover:bg-sunken focus:border-brand">
        <option value="">All branches</option>
        {branches.map((branch) => <option key={branch} value={branch}>{branch}</option>)}
      </select>
    </label>
  );
}

export function ShellChrome({ branches, children }: {
  branches: string[];
  children: React.ReactNode;
}) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [zoomLevel, setZoom] = useState(1);
  const [items, setItems] = useState<Notification[]>([]);
  const [privileged, setPrivileged] = useState(false);
  useEffect(() => {
    let active = true;
    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((me) => { if (active && me) setPrivileged(["Admin", "CEO", "Owner"].includes(me.role)); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const load = () => fetch("/api/notifications")
      .then((r) => r.json())
      .then((data) => { if (active && Array.isArray(data)) setItems(data); })
      .catch(() => {});
    load();
    const timer = window.setInterval(load, 60000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  useEffect(() => {
    const seen = new Set<string>();
    function report(message: string, stack?: string) {
      const key = message.slice(0, 200);
      if (seen.has(key)) return;
      seen.add(key);
      if (seen.size > 50) seen.clear();
      void fetch("/api/monitor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          level: "error",
          message: message.slice(0, 500),
          path: window.location.pathname,
          stack: stack?.slice(0, 3000),
        }),
        keepalive: true,
      }).catch(() => undefined);
    }
    function onError(event: ErrorEvent) {
      report(event.message || "Client error", event.error instanceof Error ? event.error.stack : undefined);
    }
    function onRejection(event: PromiseRejectionEvent) {
      const reason = event.reason;
      const isError = reason instanceof Error;
      report(isError ? reason.message : "Unhandled promise rejection", isError ? reason.stack : undefined);
    }
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  const panel = useRef<HTMLDivElement>(null);
  const [, start] = useTransition();
  const unread = items.filter((n) => !n.read).length;

  function close() {
    setOpen(false);
  }
  function markAll() {
    const ids = items.filter((n) => !n.read).map((n) => n.id);
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    start(() => markNotificationsRead(ids));
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 flex h-[52px] items-center gap-2.5 border-b border-line bg-surface px-3">
          <span className="absolute inset-x-0 top-0 h-[3px] bg-brand" />
          <Link href="/home" className="flex shrink-0 items-center gap-2">
            <Image src="/brand/honda-logo.svg" alt="Honda" width={34} height={26} />
            <span className="text-sm font-bold text-heading">YASH HONDA</span>
          </Link>
          <span className="hidden text-sm font-bold text-heading lg:block">Booking System</span>
          <Suspense fallback={<span className="text-[11px] text-muted">Branch…</span>}>
            <BranchSelect branches={branches} />
          </Suspense>
          <div className="flex-1" />
          <Link
            href="/bookings/new"
            className="btn primary sm shrink-0 whitespace-nowrap"
          >
            + New Booking
          </Link>
          <button onClick={() => setZoom(0.9)} title="Compact size" className="rounded-md border border-line px-1.5 py-0.5 text-[10px] font-bold text-body hover:bg-brand hover:text-white">A-</button>
          <button onClick={() => setZoom(1)} title="Default size" className="rounded-md border border-line px-1.5 py-0.5 text-xs font-bold text-body hover:bg-brand hover:text-white">A</button>
          <button onClick={() => setZoom(1.15)} title="Large size" className="rounded-md border border-line px-1.5 py-0.5 text-sm font-bold text-body hover:bg-brand hover:text-white">A+</button>
          <button onClick={() => setOpen(true)} className="relative rounded-lg p-1.5 text-muted hover:bg-sunken" aria-label={`Notifications, ${unread} unread`}>
            <Bell size={18} />
            {unread > 0 ? <span className="absolute right-0 top-0 grid h-[15px] min-w-[15px] place-items-center rounded-full border-2 border-surface bg-brand px-[3px] text-[9px] font-bold text-white">{unread}</span> : null}
          </button>
          <div className="flex items-center gap-1.5">
            <Link href="/profile" title="My profile" className="grid h-7 w-7 place-items-center rounded-full bg-brand text-[10px] font-bold text-white hover:brightness-110">YH</Link>
            <form action={logout}>
              <button type="submit" title="Log out" aria-label="Log out" className="grid h-7 w-7 place-items-center rounded-lg border border-line text-brand hover:border-brand hover:bg-brand-soft">
                <LogOut size={15} />
              </button>
            </form>
          </div>
        </header>

      <main className="mx-auto max-w-[1440px] overflow-hidden px-3 py-2" style={{ zoom: zoomLevel, height: `calc((100vh - 102px) / ${zoomLevel})` }}>
        <div key={path} className="page-enter stagger h-full overflow-y-auto pr-1">{children}</div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid h-12 border-t border-line bg-surface" style={{ gridTemplateColumns: `repeat(${privileged ? nav.length : nav.length - 2}, minmax(0,1fr))` }}>
        {nav.filter((item) => privileged || (item.href !== "/reports" && item.href !== "/admin")).map((item) => {
          const active = path.startsWith(item.href) || (item.href === "/bookings" && path.startsWith("/work"));
          return (
            <Link key={item.label} href={item.href} prefetch
              onMouseEnter={() => router.prefetch(item.href)}
              onTouchStart={() => router.prefetch(item.href)}
              className={cn("flex flex-col items-center justify-center gap-[3px] rounded-lg text-[10px] font-semibold", active ? "bg-brand text-white" : "text-muted hover:bg-sunken")}>
              <item.icon size={20} />{item.label}
            </Link>
          );
        })}
      </nav>

      {open ? (
        <div className="fixed inset-0 z-[300] bg-[#111827]/50" onClick={close}>
          <div ref={panel} role="dialog" aria-modal="true" aria-label="Notifications" className="fixed bottom-0 right-0 top-0 flex w-full max-w-[380px] flex-col bg-surface shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-line p-4">
              <div><h2 className="m-0 text-base font-bold text-heading">Notifications</h2><div className="text-[11px] text-muted">Live · in-app only</div></div>
              <button onClick={close} className="grid h-8 w-8 place-items-center rounded-lg bg-sunken" aria-label="Close"><X size={16} /></button>
            </div>
            <div className="flex-1 overflow-auto px-4">
              {items.length === 0 ? <p className="py-8 text-center text-xs text-muted">No notifications yet.</p> : items.map((n) => (
                <div key={n.id} className="flex gap-2 border-b border-line-soft py-3">
                  <span className={cn("mt-1 h-2 w-2 shrink-0 rounded-full", n.read ? "bg-line" : "bg-brand")} />
                  <div>
                    {n.related_booking_id ? <Link href={`/bookings/${n.related_booking_id}`} onClick={close} className="text-[13px] font-semibold text-heading hover:text-brand">{n.title}</Link> : <div className="text-[13px] font-semibold text-heading">{n.title}</div>}
                    <div className="text-[11px] text-muted">{n.body}</div>
                    <div className="text-[10px] text-muted">{new Date(n.created_at).toLocaleString("en-IN")}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-line p-4 space-y-2">
              <button onClick={markAll} className="btn ghost block" disabled={unread === 0}>Mark all as read</button>
              <form action={logout}><button className="btn ghost block">Sign out</button></form>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
