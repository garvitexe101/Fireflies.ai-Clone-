"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Flame,
  Home,
  Sparkles,
  Video,
  CheckSquare,
  LayoutGrid,
  BarChart3,
  Activity,
  Puzzle,
  Users,
  Settings,
  Search,
  Bell,
  ChevronDown,
  Moon,
  Sun,
  Bot,
  Upload,
  ClipboardPaste,
  PenLine,
  Clock,
  ChevronRight,
  Menu,
  X,
  UserPlus,
  Coins,
  ChevronsLeft,
  ChevronsRight,
  ShieldCheck,
  HelpCircle,
  LogOut,
  Globe,
  AudioLines,
} from "lucide-react";
import { api } from "@/lib/api";
import { formatMeetingDate, formatTimestamp, getInitials, platformLabel } from "@/lib/format";
import { useApp } from "@/components/providers/AppProviders";
import { LiveBotModal } from "@/components/modals/LiveBotModal";
import type { AuthUser, GlobalSearchHit } from "@/types/meeting";

interface AppShellProps {
  children: React.ReactNode;
  pageTitle?: string;
  breadcrumb?: React.ReactNode;
  headerActions?: React.ReactNode;
  defaultCollapsedSidebar?: boolean;
  onNewMeetingClick?: () => void;
}

const NAV_PRIMARY = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/meetings", label: "Meetings", icon: Video },
  { href: "/status", label: "Meeting Status", icon: Activity },
  { href: "/meetings?scope=uploads", label: "Uploads", icon: Upload, matchScope: "uploads" },
  { href: "/integrations", label: "Integrations", icon: Puzzle },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/ai-apps", label: "AI Apps", icon: LayoutGrid },
  { href: "/askfred", label: "AskFred", icon: Sparkles, badge: "NEW" },
  { href: "/soundbites", label: "Soundbites", icon: AudioLines },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/team", label: "Team", icon: Users },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({
  children,
  pageTitle = "Home",
  breadcrumb,
  headerActions,
  defaultCollapsedSidebar = false,
  onNewMeetingClick,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme, setLiveBotOpen, toast } = useApp();

  const [collapsed, setCollapsed] = useState(defaultCollapsedSidebar);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchHits, setSearchHits] = useState<GlobalSearchHit[]>([]);
  const [searching, setSearching] = useState(false);

  const [captureOpen, setCaptureOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifTab, setNotifTab] = useState<"alerts" | "status">("alerts");
  const [profileOpen, setProfileOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api
      .me()
      .then(setCurrentUser)
      .catch(() => {});
  }, []);

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // proceed to login/landing even if logout request failed
    }
    setProfileOpen(false);
    router.push("/login");
    router.refresh();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchModalOpen(true);
      } else if (e.key === "Escape") {
        setSearchModalOpen(false);
        setCaptureOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (searchModalOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [searchModalOpen]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchHits([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const hits = await api.globalSearch(q);
        setSearchHits(hits);
      } catch {
        setSearchHits([]);
      } finally {
        setSearching(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const triggerCreateModal = (mode: string) => {
    setCaptureOpen(false);
    if (onNewMeetingClick) {
      onNewMeetingClick();
    } else {
      router.push(`/meetings?new=1&mode=${mode}`);
    }
  };

  const isRouteActive = (href: string, matchScope?: string) => {
    if (matchScope) return false;
    if (href === "/home") return pathname === "/home";
    if (href === "/meetings") return pathname === "/meetings" || pathname.startsWith("/meetings/");
    return pathname.startsWith(href);
  };

  return (
    <div className="min-h-screen flex bg-[var(--ff-bg)] text-[var(--ff-text)]">
      {/* Mobile Sidebar Drawer */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 bg-black/40 md:hidden flex"
          onClick={() => setMobileOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-60 bg-[var(--ff-surface)] border-r border-[var(--ff-border)] h-full flex flex-col p-3"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--ff-border)]">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#6938EF] to-[#CF72FA] flex items-center justify-center text-white">
                  <Flame className="w-4 h-4" />
                </div>
                <span className="font-bold text-sm">fireflies.ai</span>
              </div>
              <button onClick={() => setMobileOpen(false)} className="p-1">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-3 space-y-0.5 flex-1 overflow-y-auto">
              {NAV_PRIMARY.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(item.href, item.matchScope);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium ${
                      active
                        ? "bg-[var(--ff-lavender)] text-[var(--ff-accent)] font-semibold"
                        : "text-[var(--ff-text-secondary)] hover:bg-[var(--ff-surface-muted)]"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      {/* Authentic Fireflies Collapsible Left Sidebar (196px expanded / 54px icon rail) */}
      <aside
        className={`no-print hidden md:flex sticky top-0 h-screen shrink-0 flex-col justify-between border-r border-[var(--ff-border)] bg-[var(--ff-surface)] transition-all duration-200 z-40 ${
          collapsed ? "w-[54px]" : "w-[196px]"
        }`}
      >
        <div className="flex flex-col flex-1 min-h-0">
          {/* Top Brand Wordmark & Collapse Button */}
          <div className="h-[52px] px-3 flex items-center justify-between border-b border-[var(--ff-border)]">
            <Link href="/home" className="flex items-center gap-2 min-w-0" title="Fireflies.ai">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#6938EF] via-[#7A5AF8] to-[#CF72FA] flex items-center justify-center text-white shrink-0">
                <Flame className="w-4 h-4" />
              </div>
              {!collapsed ? (
                <span className="font-bold text-[15px] tracking-tight text-[var(--ff-text)] truncate">
                  fireflies<span className="text-[var(--ff-accent)]">.ai</span>
                </span>
              ) : null}
            </Link>

            {!collapsed ? (
              <button
                onClick={() => setCollapsed(true)}
                className="p-1 rounded-md text-[var(--ff-text-muted)] hover:bg-[var(--ff-surface-muted)] hover:text-[var(--ff-text)] cursor-pointer"
                title="Collapse sidebar"
              >
                <ChevronsLeft className="w-4 h-4" />
              </button>
            ) : null}
          </div>

          {/* Expand trigger when collapsed */}
          {collapsed ? (
            <button
              onClick={() => setCollapsed(false)}
              className="mx-auto mt-2 p-1.5 rounded-md text-[var(--ff-text-muted)] hover:bg-[var(--ff-surface-muted)] hover:text-[var(--ff-text)] cursor-pointer"
              title="Expand sidebar"
            >
              <ChevronsRight className="w-4 h-4" />
            </button>
          ) : null}

          {/* Navigation Rows */}
          <nav className="flex-1 overflow-y-auto px-2 py-2.5 space-y-0.5">
            {NAV_PRIMARY.map((item) => {
              const Icon = item.icon;
              const active = isRouteActive(item.href, item.matchScope);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  className={`flex items-center ${
                    collapsed ? "justify-center px-0 py-2" : "justify-between px-2.5 py-2"
                  } rounded-lg text-[13px] font-medium transition ${
                    active
                      ? "bg-[var(--ff-lavender)] text-[var(--ff-accent)] font-semibold"
                      : "text-[var(--ff-text-secondary)] hover:bg-[var(--ff-surface-muted)] hover:text-[var(--ff-text)]"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    {!collapsed ? <span className="truncate">{item.label}</span> : null}
                  </span>
                  {!collapsed && item.badge ? (
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[#15B79E] text-white">
                      {item.badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Workspace Footer (Your Privacy Choices) */}
        <div className="p-2.5 border-t border-[var(--ff-border)] space-y-1">
          {!collapsed ? (
            <button
              onClick={() =>
                toast("Privacy & SOC2 Controls", "Zero-data-retention mode is active.", "info")
              }
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-[11px] text-[var(--ff-text-muted)] hover:bg-[var(--ff-surface-muted)] cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#15B79E] shrink-0" />
              <span className="truncate">Your Privacy Choices</span>
            </button>
          ) : (
            <button
              onClick={() =>
                toast("Privacy & SOC2 Controls", "Zero-data-retention mode is active.", "info")
              }
              title="Your Privacy Choices"
              className="w-full flex justify-center py-1.5 rounded-lg text-[var(--ff-text-muted)] hover:bg-[var(--ff-surface-muted)] cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-[#15B79E]" />
            </button>
          )}
        </div>
      </aside>

      {/* Right Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Slim 52px Fireflies Header Bar */}
        <header className="no-print sticky top-0 z-30 h-[52px] border-b border-[var(--ff-border)] bg-[var(--ff-surface)] px-4 lg:px-5 flex items-center justify-between gap-3">
          {/* Left: Page Title or Breadcrumb */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-1.5 rounded-lg text-[var(--ff-text-muted)] hover:bg-[var(--ff-surface-muted)]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            {breadcrumb ? (
              <div className="min-w-0">{breadcrumb}</div>
            ) : (
              <h1 className="text-[15px] font-bold text-[var(--ff-text)] truncate">{pageTitle}</h1>
            )}
          </div>

          {/* Center: Search by title or keyword Ctrl + K */}
          <button
            type="button"
            onClick={() => setSearchModalOpen(true)}
            className={`hidden sm:flex items-center justify-between gap-3 w-full rounded-lg border border-[var(--ff-border)] bg-[var(--ff-bg)] hover:border-[var(--ff-lavender-border)] px-3 py-1.5 text-xs text-[var(--ff-text-muted)] transition cursor-pointer ${
              breadcrumb ? "max-w-[240px] lg:max-w-[290px]" : "max-w-sm lg:max-w-md"
            }`}
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 shrink-0" />
              Search by title or keyword...
            </span>
            <kbd className="px-1.5 py-0.5 rounded bg-[var(--ff-surface)] border border-[var(--ff-border)] text-[10px] font-mono text-[var(--ff-text-muted)] shrink-0">
              Ctrl + K
            </kbd>
          </button>

          {/* Right: Custom Notepad actions OR Get AI credits, Invite, Capture ▾, Bell, Help, Avatar */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setSearchModalOpen(true)}
              className="sm:hidden p-1.5 rounded-lg border border-[var(--ff-border)] text-[var(--ff-text-muted)]"
              aria-label="Global search"
            >
              <Search className="w-4 h-4" />
            </button>

            {headerActions ? (
              headerActions
            ) : (
              <>
                <Link
                  href="/settings"
                  className="hidden xl:inline-flex items-center gap-1.5 rounded-full border border-[var(--ff-lavender-border)] bg-[var(--ff-lavender)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ff-accent)] hover:bg-[var(--ff-lavender-hover)] transition"
                >
                  <Coins className="w-3 h-3" />
                  Get AI credits
                </Link>

                <button
                  onClick={() =>
                    toast(
                      "Invite Teammate — Coming Soon",
                      "Team workspace invites are mocked in this build.",
                      "info",
                    )
                  }
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[var(--ff-border)] bg-[var(--ff-surface)] hover:bg-[var(--ff-surface-muted)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ff-text)] transition cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5 text-[var(--ff-text-muted)]" />
                  Invite
                </button>
              </>
            )}

            {/* Primary Purple Capture Split Dropdown */}
            <div className="relative">
              <button
                onClick={() => {
                  setCaptureOpen((v) => !v);
                  setNotifOpen(false);
                  setProfileOpen(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ff-accent)] hover:bg-[var(--ff-accent-hover)] text-white px-3 py-1.5 text-xs font-semibold shadow-xs transition cursor-pointer"
              >
                Capture
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {captureOpen ? (
                <div className="absolute right-0 mt-2 w-60 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] shadow-xl p-1.5 z-50 text-xs">
                  <button
                    onClick={() => {
                      setCaptureOpen(false);
                      setLiveBotOpen(true);
                    }}
                    className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[var(--ff-text)] hover:bg-[var(--ff-lavender)] hover:text-[var(--ff-accent)] cursor-pointer"
                  >
                    <Bot className="w-4 h-4 text-[var(--ff-accent)]" />
                    <div>
                      <p className="font-semibold">Add to live meeting</p>
                      <p className="text-[11px] text-[var(--ff-text-muted)]">
                        Zoom, Meet, MS Teams
                      </p>
                    </div>
                  </button>
                  <button
                    onClick={() => triggerCreateModal("upload")}
                    className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[var(--ff-text)] hover:bg-[var(--ff-lavender)] hover:text-[var(--ff-accent)] cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-[#15B79E]" />
                    <div>
                      <p className="font-semibold">Upload audio / transcript</p>
                      <p className="text-[11px] text-[var(--ff-text-muted)]">
                        .vtt, .txt, .json, .mp3, .mp4
                      </p>
                    </div>
                  </button>
                  <button
                    onClick={() => triggerCreateModal("paste")}
                    className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[var(--ff-text)] hover:bg-[var(--ff-lavender)] hover:text-[var(--ff-accent)] cursor-pointer"
                  >
                    <ClipboardPaste className="w-4 h-4 text-sky-500" />
                    <div>
                      <p className="font-semibold">Paste transcript text</p>
                      <p className="text-[11px] text-[var(--ff-text-muted)]">
                        Auto-parse &amp; summarize
                      </p>
                    </div>
                  </button>
                  <button
                    onClick={() => triggerCreateModal("manual")}
                    className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[var(--ff-text)] hover:bg-[var(--ff-lavender)] hover:text-[var(--ff-accent)] cursor-pointer"
                  >
                    <PenLine className="w-4 h-4 text-amber-500" />
                    <div>
                      <p className="font-semibold">Manual meeting note</p>
                      <p className="text-[11px] text-[var(--ff-text-muted)]">
                        Log structured notes
                      </p>
                    </div>
                  </button>
                </div>
              ) : null}
            </div>

            {/* Notifications + Meeting Status Popover */}
            <div className="relative">
              <button
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setCaptureOpen(false);
                  setProfileOpen(false);
                }}
                className="relative p-1.5 rounded-lg text-[var(--ff-text-muted)] hover:bg-[var(--ff-surface-muted)] hover:text-[var(--ff-text)] transition cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#FE5858]" />
              </button>

              {notifOpen ? (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] shadow-xl p-3 z-50">
                  <div className="flex items-center gap-2 border-b border-[var(--ff-border)] pb-2 mb-2.5">
                    <button
                      onClick={() => setNotifTab("alerts")}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                        notifTab === "alerts"
                          ? "bg-[var(--ff-lavender)] text-[var(--ff-accent)]"
                          : "text-[var(--ff-text-muted)]"
                      }`}
                    >
                      Notifications
                    </button>
                    <button
                      onClick={() => setNotifTab("status")}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                        notifTab === "status"
                          ? "bg-[var(--ff-lavender)] text-[var(--ff-accent)]"
                          : "text-[var(--ff-text-muted)]"
                      }`}
                    >
                      Meeting Status
                    </button>
                  </div>

                  {notifTab === "alerts" ? (
                    <div className="space-y-2 text-xs">
                      <div className="rounded-lg bg-[var(--ff-bg)] p-2.5 border border-[var(--ff-border)]">
                        <p className="font-semibold text-[var(--ff-text)]">
                          Super Summary ready: Q4 Product Roadmap
                        </p>
                        <p className="text-[var(--ff-text-muted)] mt-0.5">
                          4 action items &amp; 2 soundbites extracted
                        </p>
                      </div>
                      <div className="rounded-lg bg-[var(--ff-bg)] p-2.5 border border-[var(--ff-border)]">
                        <p className="font-semibold text-[var(--ff-text)]">
                          Priya Patel commented on a transcript line
                        </p>
                        <p className="text-[var(--ff-text-muted)] mt-0.5">
                          &ldquo;Customers love citation-backed tasks.&rdquo;
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between rounded-lg bg-[var(--ff-bg)] p-2.5 border border-[var(--ff-border)]">
                        <div>
                          <p className="font-semibold text-[var(--ff-text)]">Q4 Product Roadmap</p>
                          <p className="text-[var(--ff-text-muted)]">Zoom · Auto-joined</p>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#15B79E]/15 text-[#15B79E]">
                          Completed
                        </span>
                      </div>
                      <Link
                        href="/status"
                        onClick={() => setNotifOpen(false)}
                        className="block text-center text-[var(--ff-accent)] font-semibold pt-1 hover:underline"
                      >
                        View all meeting statuses →
                      </Link>
                    </div>
                  )}
                </div>
              ) : null}
            </div>

            <button
              onClick={toggleTheme}
              className="p-1.5 rounded-lg text-[var(--ff-text-muted)] hover:bg-[var(--ff-surface-muted)] hover:text-[var(--ff-text)] transition cursor-pointer"
              title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              aria-label="Toggle dark mode"
            >
              {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <button
              onClick={() =>
                toast(
                  "Fireflies Help Guide",
                  "Press Ctrl+K anytime to search across all meeting transcripts.",
                  "info",
                )
              }
              className="hidden lg:inline-flex p-1.5 rounded-lg text-[var(--ff-text-muted)] hover:bg-[var(--ff-surface-muted)] cursor-pointer"
              title="Help & Shortcuts"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            {/* Profile Avatar */}
            <div className="relative">
              <button
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setCaptureOpen(false);
                  setNotifOpen(false);
                }}
                className="w-7 h-7 rounded-full bg-[var(--ff-accent)] text-white text-[11px] font-bold flex items-center justify-center cursor-pointer"
                title={currentUser ? `${currentUser.name} (${currentUser.email})` : "Account"}
              >
                {getInitials(currentUser?.name || "Alex Rivera")}
              </button>

              {profileOpen ? (
                <div className="absolute right-0 mt-2 w-60 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] shadow-xl p-2 z-50 text-xs">
                  <div className="px-3 py-2 border-b border-[var(--ff-border)]">
                    <p className="font-bold text-sm text-[var(--ff-text)]">
                      {currentUser?.name || "Alex Rivera"}
                    </p>
                    <p className="text-[var(--ff-text-muted)] truncate">
                      {currentUser?.email || "alex@arcfront.dev"} ·{" "}
                      {currentUser?.role || "Workspace"}
                    </p>
                  </div>
                  <div className="pt-1 space-y-0.5">
                    <Link
                      href="/soundbites"
                      onClick={() => setProfileOpen(false)}
                      className="block rounded-lg px-3 py-2 hover:bg-[var(--ff-surface-muted)]"
                    >
                      Soundbites &amp; Playlists
                    </Link>
                    <Link
                      href="/settings"
                      onClick={() => setProfileOpen(false)}
                      className="block rounded-lg px-3 py-2 hover:bg-[var(--ff-surface-muted)]"
                    >
                      Settings &amp; Topic Trackers
                    </Link>
                    <Link
                      href="/ai-apps"
                      onClick={() => setProfileOpen(false)}
                      className="block rounded-lg px-3 py-2 hover:bg-[var(--ff-surface-muted)]"
                    >
                      AI Apps &amp; Skills
                    </Link>
                    <Link
                      href="/analytics"
                      onClick={() => setProfileOpen(false)}
                      className="block rounded-lg px-3 py-2 hover:bg-[var(--ff-surface-muted)]"
                    >
                      Conversation Analytics
                    </Link>
                    <Link
                      href="/?preview=landing"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-[var(--ff-surface-muted)]"
                    >
                      <Globe className="w-3.5 h-3.5 text-[var(--ff-text-muted)]" />
                      Public Landing Page
                    </Link>
                    <button
                      onClick={() => {
                        toggleTheme();
                        setProfileOpen(false);
                      }}
                      className="w-full text-left rounded-lg px-3 py-2 hover:bg-[var(--ff-surface-muted)] cursor-pointer"
                    >
                      Switch to {theme === "light" ? "Dark" : "Light"} Mode
                    </button>
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 text-left rounded-lg px-3 py-2 text-[#FE5858] hover:bg-[#FE5858]/10 font-semibold cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign out
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="flex-1 min-w-0">{children}</main>
      </div>

      {/* Ctrl+K Global Search Modal */}
      {searchModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 backdrop-blur-xs pt-20 p-4"
          onClick={() => setSearchModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl border border-[var(--ff-border)] bg-[var(--ff-surface)] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--ff-border)]">
              <Search className="w-4 h-4 text-[var(--ff-accent)]" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search across all meetings, speakers, summaries, and transcript quotes..."
                className="flex-1 bg-transparent text-sm text-[var(--ff-text)] focus:outline-none"
              />
              <button
                onClick={() => setSearchModalOpen(false)}
                className="text-xs px-2 py-0.5 rounded bg-[var(--ff-surface-muted)] text-[var(--ff-text-muted)]"
              >
                ESC
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto divide-y divide-[var(--ff-border)]">
              {searchQuery.trim().length < 2 ? (
                <div className="p-8 text-center text-xs text-[var(--ff-text-muted)]">
                  Type at least 2 characters to search across every transcript and meeting summary.
                </div>
              ) : searching ? (
                <div className="p-8 text-center text-xs text-[var(--ff-text-muted)]">
                  Searching workspace transcripts...
                </div>
              ) : searchHits.length === 0 ? (
                <div className="p-8 text-center text-sm text-[var(--ff-text-muted)]">
                  No matches found for &ldquo;{searchQuery}&rdquo;.
                </div>
              ) : (
                searchHits.map((hit) => (
                  <div key={hit.meeting_id} className="p-4 hover:bg-[var(--ff-bg)] transition">
                    <Link
                      href={`/meetings/${hit.meeting_id}?q=${encodeURIComponent(searchQuery)}`}
                      onClick={() => setSearchModalOpen(false)}
                      className="flex items-center justify-between gap-2"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[var(--ff-text)]">
                          {hit.meeting_title}
                        </p>
                        <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">
                          {formatMeetingDate(hit.meeting_date)} · {platformLabel(hit.platform)} ·{" "}
                          {hit.matched_in.join(", ")}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[var(--ff-text-muted)]" />
                    </Link>

                    {hit.matching_segments.length > 0 ? (
                      <div className="mt-2 space-y-1.5">
                        {hit.matching_segments.slice(0, 2).map((seg) => (
                          <Link
                            key={seg.segment_id}
                            href={`/meetings/${hit.meeting_id}?t=${Math.floor(seg.start_time)}&q=${encodeURIComponent(searchQuery)}`}
                            onClick={() => setSearchModalOpen(false)}
                            className="flex items-start gap-2 rounded-lg bg-[var(--ff-lavender)]/60 px-2.5 py-1.5 text-xs hover:ring-1 hover:ring-[var(--ff-accent)]"
                          >
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--ff-accent)] font-semibold shrink-0 mt-0.5">
                              <Clock className="w-3 h-3" />
                              {formatTimestamp(seg.start_time)}
                            </span>
                            <span className="text-[var(--ff-text-secondary)] line-clamp-2">
                              <strong className="text-[var(--ff-text)]">{seg.speaker_name}:</strong>{" "}
                              {seg.text}
                            </span>
                          </Link>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}

      <LiveBotModal />
    </div>
  );
}
