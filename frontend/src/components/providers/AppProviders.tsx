"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { CheckCircle2, Info, AlertCircle, X } from "lucide-react";

type Theme = "light" | "dark";

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: "success" | "info" | "error";
}

interface AppContextValue {
  theme: Theme;
  toggleTheme: () => void;
  toast: (title: string, description?: string, variant?: ToastItem["variant"]) => void;
  isLiveBotOpen: boolean;
  setLiveBotOpen: (open: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [isLiveBotOpen, setLiveBotOpen] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem("ff_theme") as Theme | null;
    const initial: Theme = saved === "dark" ? "dark" : "light";
    setTheme(initial);
    document.documentElement.classList.toggle("dark", initial === "dark");
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: Theme = prev === "light" ? "dark" : "light";
      window.localStorage.setItem("ff_theme", next);
      document.documentElement.classList.toggle("dark", next === "dark");
      return next;
    });
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (title: string, description?: string, variant: ToastItem["variant"] = "success") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, title, description, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  return (
    <AppContext.Provider
      value={{ theme, toggleTheme, toast, isLiveBotOpen, setLiveBotOpen }}
    >
      {children}

      {/* Toast Notification Stack */}
      <div className="no-print fixed bottom-20 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map((item) => (
          <div
            key={item.id}
            className="pointer-events-auto flex items-start gap-3 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-surface)] p-3.5 shadow-lg transition-all"
          >
            {item.variant === "success" && (
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
            )}
            {item.variant === "info" && (
              <Info className="w-5 h-5 text-[var(--ff-accent)] shrink-0 mt-0.5" />
            )}
            {item.variant === "error" && (
              <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[var(--ff-text)]">{item.title}</p>
              {item.description ? (
                <p className="text-xs text-[var(--ff-text-muted)] mt-0.5">{item.description}</p>
              ) : null}
            </div>
            <button
              onClick={() => dismissToast(item.id)}
              className="text-[var(--ff-text-muted)] hover:text-[var(--ff-text)] p-0.5"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside AppProviders");
  }
  return ctx;
}
