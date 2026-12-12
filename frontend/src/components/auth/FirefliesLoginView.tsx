"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ArrowUp,
  KeyRound,
  Lock,
  Loader2,
  Mail,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { api } from "@/lib/api";
import { useApp } from "@/components/providers/AppProviders";
import type { AuthResponse } from "@/types/meeting";

type AuthMode = "demo" | "sso" | "email-login" | "email-signup";

export function FirefliesLoginView({ initialMode = "demo" }: { initialMode?: AuthMode }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useApp();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [ssoEmail, setSsoEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const nextUrl = (() => {
    const raw = searchParams.get("next");
    if (raw && raw.startsWith("/") && !raw.startsWith("//")) return raw;
    return "/home";
  })();

  const finishLogin = (res: AuthResponse) => {
    toast("Welcome to Fireflies", `Signed in as ${res.user.name}.`);
    if (!res.user.onboarding_completed) {
      const target =
        nextUrl !== "/home" ? `/onboarding?next=${encodeURIComponent(nextUrl)}` : "/onboarding";
      router.push(target);
    } else {
      router.push(nextUrl);
    }
    router.refresh();
  };

  const handleOAuthDemo = async (provider: "demo" | "sso") => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const targetEmail =
        provider === "sso" && ssoEmail.trim() ? ssoEmail.trim() : "alex@arcfront.dev";
      const res = await api.oauthDemo({
        provider,
        email: targetEmail,
        name: provider === "demo" ? "Alex Rivera" : undefined,
      });
      finishLogin(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res =
        mode === "email-signup"
          ? await api.register({ name: name.trim(), email: email.trim(), password })
          : await api.login({ email: email.trim(), password });
      finishLogin(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-white flex items-center justify-center p-4 sm:p-6">
      {/* Centered 2-Column Fireflies Modal Card */}
      <div className="w-full max-w-[1040px] rounded-2xl border border-white/10 bg-[#111114] shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Left Column: Auth Form */}
        <div className="md:col-span-6 p-7 sm:p-9 flex flex-col justify-between gap-6 border-b md:border-b-0 md:border-r border-white/10">
          <div className="space-y-6">
            {/* Top-left Fireflies Logo Tile */}
            <div className="flex items-center justify-between">
              <Link
                href="/?preview=landing"
                className="inline-flex items-center gap-2.5 group"
                title="Back to Fireflies.ai"
              >
                <div className="w-9 h-9 rounded-xl border border-white/15 bg-[#19191E] flex items-center justify-center">
                  <span className="w-6 h-6 rounded-md bg-gradient-to-br from-[#F62E8E] via-[#CF72FA] to-[#6938EF] flex items-center justify-center text-white font-black text-xs">
                    F
                  </span>
                </div>
                <span className="text-sm font-bold text-white/90 group-hover:text-white">
                  fireflies.ai
                </span>
              </Link>
              <Link
                href="/?preview=landing"
                className="text-xs text-[#98A2B3] hover:text-white transition"
              >
                ← Landing page
              </Link>
            </div>

            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-white leading-snug">
                Get the #1 AI Assistant for <br />
                Your Meetings
              </h1>
              <p className="text-[11px] text-[#98A2B3] mt-3 leading-relaxed">
                By clicking &ldquo;Continue&rdquo;, you agree to our{" "}
                <span className="underline text-[#D0D5DD]">Terms of Service</span>, acknowledge{" "}
                <span className="underline text-[#D0D5DD]">Privacy Policy</span> &amp; consent to
                Fireflies recording and using your voice data to provide Fireflies&apos; services.
              </p>
            </div>

            {errorMsg ? (
              <div className="rounded-xl border border-[#FE5858]/40 bg-[#FE5858]/10 px-3.5 py-2.5 text-xs text-[#FCA5A5]">
                {errorMsg}
              </div>
            ) : null}

            {mode === "demo" ? (
              <div className="space-y-3">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleOAuthDemo("demo")}
                  className="w-full flex items-center justify-between rounded-xl border border-[#7A5AF8]/50 bg-[#7A5AF8]/15 hover:bg-[#7A5AF8]/25 px-4 py-3 text-sm font-semibold text-white transition cursor-pointer disabled:opacity-60"
                >
                  <span className="flex items-center gap-3">
                    <Sparkles className="w-4 h-4 text-[#BDB4FE]" />
                    Continue with Demo Workspace (Alex Rivera)
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#D4D6FF]" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setMode("email-login");
                  }}
                  className="w-full flex items-center justify-between rounded-xl border border-white/10 bg-[#1A1A20] hover:bg-[#22222A] hover:border-[#7A5AF8]/50 px-4 py-3 text-sm font-medium text-white transition cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Mail className="w-4 h-4 text-[#98A2B3]" />
                    Sign in with Email &amp; Password
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#D4D6FF]" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setMode("email-signup");
                  }}
                  className="w-full flex items-center justify-between rounded-xl border border-white/10 bg-[#1A1A20] hover:bg-[#22222A] hover:border-[#7A5AF8]/50 px-4 py-3 text-sm font-medium text-white transition cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <UserPlus className="w-4 h-4 text-[#98A2B3]" />
                    Create New Account (Role Onboarding)
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#D4D6FF]" />
                </button>

                <div className="pt-2 flex flex-col items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setMode("sso");
                    }}
                    className="inline-flex items-center gap-1.5 underline text-[#98A2B3] hover:text-white cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Use Single Sign-On (Demo Email)
                  </button>
                </div>
              </div>
            ) : mode === "sso" ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleOAuthDemo("sso");
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-medium text-[#98A2B3] mb-1.5">
                    Work Email
                  </label>
                  <input
                    type="email"
                    required
                    value={ssoEmail}
                    onChange={(e) => setSsoEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full rounded-xl border border-white/15 bg-[#1A1A20] px-3.5 py-2.5 text-sm text-white placeholder:text-[#667085] focus:outline-none focus:ring-2 focus:ring-[#7A5AF8]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#7A5AF8] hover:bg-[#6938EF] py-2.5 text-sm font-semibold text-white transition cursor-pointer"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  Login With SSO
                  <ArrowRight className="w-4 h-4" />
                </button>
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => setMode("demo")}
                    className="text-xs underline text-[#98A2B3] hover:text-white cursor-pointer"
                  >
                    Back
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleEmailSubmit} className="space-y-3.5">
                {mode === "email-signup" ? (
                  <div>
                    <label className="block text-xs font-medium text-[#98A2B3] mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Rivera"
                      className="w-full rounded-xl border border-white/15 bg-[#1A1A20] px-3.5 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#7A5AF8]"
                    />
                  </div>
                ) : null}

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-[#98A2B3]">Email</label>
                    {mode === "email-login" ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEmail("alex@arcfront.dev");
                          setPassword("fireflies123");
                        }}
                        className="text-[11px] text-[#BDB4FE] hover:underline cursor-pointer"
                      >
                        Fill demo credentials
                      </button>
                    ) : null}
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@arcfront.dev"
                    className="w-full rounded-xl border border-white/15 bg-[#1A1A20] px-3.5 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#7A5AF8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#98A2B3] mb-1">Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-white/15 bg-[#1A1A20] px-3.5 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#7A5AF8]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#7A5AF8] hover:bg-[#6938EF] py-2.5 text-sm font-semibold text-white transition cursor-pointer disabled:opacity-60"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  {mode === "email-signup" ? "Create Account" : "Sign In"}
                  <ArrowRight className="w-4 h-4" />
                </button>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setMode(mode === "email-signup" ? "email-login" : "email-signup")
                    }
                    className="text-[#BDB4FE] hover:underline cursor-pointer"
                  >
                    {mode === "email-signup"
                      ? "Already have an account? Sign in"
                      : "New here? Create an account"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("demo")}
                    className="underline text-[#98A2B3] hover:text-white cursor-pointer"
                  >
                    Back
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Bottom Security Compliance Strip */}
          <div className="pt-4 border-t border-white/10 flex items-center justify-center gap-2 text-[10px] font-semibold tracking-wider text-[#98A2B3] uppercase">
            <Lock className="w-3.5 h-3.5 text-[#15B79E] shrink-0" />
            <span>SOC 2 TYPE II · GDPR · HIPAA · 256-BIT ENCRYPTION</span>
          </div>
        </div>

        {/* Right Column: Ambient Product Mockup + Social Proof */}
        <div className="md:col-span-6 p-7 sm:p-9 relative overflow-hidden flex flex-col justify-between gap-6 bg-[#0D0B14]">
          {/* Radial Ambient Glow */}
          <div
            className="absolute -top-20 -right-20 w-80 h-80 rounded-full opacity-35 blur-3xl pointer-events-none"
            style={{
              background: "radial-gradient(circle, #7A5AF8 0%, #3B82F6 50%, transparent 100%)",
            }}
          />

          {/* Meeting Summary + Overlapping AskFred Card Mockup */}
          <div className="relative space-y-3 pt-2">
            <div className="rounded-2xl border border-white/10 bg-[#16151E] p-5 space-y-3 shadow-xl">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-white">Marketing Sync</h2>
                  <p className="text-[11px] text-[#98A2B3]">Jan 15, 11:30 AM</p>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-[#7A5AF8]/20 text-[#BDB4FE] text-[10px] font-semibold">
                  Summarized
                </span>
              </div>
              <div className="space-y-2 text-xs">
                <p className="font-semibold text-sky-400">🚀 Priorities: 00:00 - 10:12</p>
                <p className="text-[#D0D5DD] leading-relaxed">
                  • Launch Q4 website refresh and sync product launch timelines with sales
                  enablement.
                </p>
                <div className="h-2 w-4/5 rounded-full bg-white/10" />
                <div className="h-2 w-3/5 rounded-full bg-white/10" />
              </div>
            </div>

            {/* Frosted AskFred Prompt Bar */}
            <div className="relative -mt-4 ml-4 rounded-xl border border-white/15 bg-[#1B1828]/95 backdrop-blur-md p-3 shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-semibold text-[#BDB4FE]">
                    <Sparkles className="w-3 h-3" />
                    AskFred
                  </span>
                  <span className="text-xs text-white truncate">
                    + List out all the tasks for the new website.
                  </span>
                </div>
                <span className="w-7 h-7 rounded-lg bg-[#7A5AF8] text-white flex items-center justify-center shrink-0">
                  <ArrowUp className="w-3.5 h-3.5" />
                </span>
              </div>
              <div
                className="absolute bottom-0 left-0 right-0 h-[2px]"
                style={{
                  background: "linear-gradient(90deg, #F62E8E 0%, #7A5AF8 55%, #3B82F6 100%)",
                }}
              />
            </div>
          </div>

          {/* Bottom Vercel + G2 Testimonial */}
          <div className="relative rounded-2xl border border-white/10 bg-[#15141C]/80 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm tracking-tight text-white">
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-white" aria-hidden="true">
                  <path d="M12 3L22 20H2L12 3Z" />
                </svg>
                <span>Vercel</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <span className="px-1.5 py-0.5 rounded bg-[#FF492C] text-white text-[10px] font-bold">
                  G2
                </span>
                <span className="text-white">4.8 / 5</span>
              </div>
            </div>

            <h3 className="text-base font-medium text-white leading-snug">
              &ldquo;Fireflies keeps me 100% present in meetings without losing any of the
              details.&rdquo;
            </h3>

            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-full bg-white/15 text-white text-xs font-bold flex items-center justify-center">
                SB
              </span>
              <div>
                <p className="text-xs font-semibold text-white">Sarup Banskota</p>
                <p className="text-[11px] text-[#98A2B3]">Head of Growth</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
