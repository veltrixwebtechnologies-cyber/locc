import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Loader2, Phone, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { authStore } from "@/lib/auth-store";
import { OtpInput, OTP_LENGTH } from "@/components/auth/otp-input";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
  validateSearch: (search: Record<string, unknown>): { redirect?: string; flow?: string } => ({
    redirect: typeof search.redirect === "string" ? search.redirect : undefined,
    flow: typeof search.flow === "string" ? search.flow : undefined,
  }),
});

const PENDING_KEY = "localshore.pending-phone-otp.v1";
const RESEND_SECONDS = 30;
const DEMO_OTP = "12345678";
// Temporary UI preview. Set VITE_DEMO_PHONE_AUTH=false after SMS is configured.
const DEMO_PHONE_AUTH = import.meta.env.VITE_DEMO_PHONE_AUTH !== "false";

function friendlyError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const message = raw.toLowerCase();
  if (message.includes("phone_provider_disabled") || message.includes("sms provider"))
    return "Phone sign in is not available yet. Please contact LocalShore support to enable SMS verification.";
  if (message.includes("expired")) return "This code expired. Request a new code.";
  if (message.includes("invalid") || message.includes("token"))
    return "That code is incorrect. Check the SMS and try again.";
  if (message.includes("rate") || message.includes("too many") || message.includes("limit"))
    return "Too many attempts. Please wait before trying again.";
  if (message.includes("network") || message.includes("fetch"))
    return "Connection failed. Check your internet connection and try again.";
  return raw || "Something went wrong. Please try again.";
}

function AuthPage() {
  const navigate = useNavigate();
  const { redirect } = Route.useSearch();
  const [countryCode, setCountryCode] = useState("+91");
  const [phone, setPhone] = useState("");
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fullPhone = `${countryCode}${phone}`;

  const done = useCallback(
    (demo = false) => {
      if (!demo && redirect === "/checkout") navigate({ to: "/checkout", replace: true });
      else navigate({ to: "/", search: { category: undefined, q: undefined }, replace: true });
    },
    [navigate, redirect],
  );

  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(PENDING_KEY) || "null") as {
        phone?: string;
        countryCode?: string;
        sentAt?: number;
      } | null;
      if (
        saved?.phone &&
        saved.countryCode &&
        saved.sentAt &&
        Date.now() - saved.sentAt < 600_000
      ) {
        setPhone(saved.phone);
        setCountryCode(saved.countryCode);
        setStep("otp");
        setCooldown(Math.max(0, RESEND_SECONDS - Math.floor((Date.now() - saved.sentAt) / 1000)));
      }
    } catch {
      sessionStorage.removeItem(PENDING_KEY);
    }
    localStorage.removeItem("localshore.pending-otp.v1");
  }, []);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active && data.session) done();
    });
    return () => {
      active = false;
    };
  }, [done]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((current) => Math.max(0, current - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const sendCode = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (busy || cooldown > 0) return;
    if (!/^\+[1-9]\d{0,2}$/.test(countryCode) || !/^\d{6,14}$/.test(phone)) {
      setError("Enter a valid country code and mobile number.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      if (!DEMO_PHONE_AUTH) {
        const { error: sendError } = await supabase.auth.signInWithOtp({
          phone: fullPhone,
          options: { shouldCreateUser: true },
        });
        if (sendError) throw sendError;
      }
      const sentAt = Date.now();
      sessionStorage.setItem(PENDING_KEY, JSON.stringify({ phone, countryCode, sentAt }));
      setOtp("");
      setStep("otp");
      setCooldown(RESEND_SECONDS);
      toast.success(DEMO_PHONE_AUTH ? "Demo code ready" : "Verification code sent");
    } catch (cause) {
      setError(friendlyError(cause));
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (otp.length !== OTP_LENGTH) {
      setError(`Enter the complete ${OTP_LENGTH}-digit code.`);
      return;
    }
    setError("");
    setBusy(true);
    try {
      if (DEMO_PHONE_AUTH) {
        if (otp !== DEMO_OTP) throw new Error("Invalid demo code");
        authStore.startDemoSession(fullPhone);
      } else {
        const { error: verifyError } = await supabase.auth.verifyOtp({
          phone: fullPhone,
          token: otp,
          type: "sms",
        });
        if (verifyError) throw verifyError;
      }
      sessionStorage.removeItem(PENDING_KEY);
      toast.success(DEMO_PHONE_AUTH ? "Demo preview started" : "Signed in successfully");
      done(DEMO_PHONE_AUTH);
    } catch (cause) {
      setError(friendlyError(cause));
    } finally {
      setBusy(false);
    }
  };

  const editNumber = () => {
    setStep("phone");
    setOtp("");
    setError("");
    setCooldown(0);
    sessionStorage.removeItem(PENDING_KEY);
  };

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-[#F8FAFC] px-4 py-8">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-xl md:grid-cols-[0.9fr_1.1fr]">
        <aside className="hidden flex-col justify-between bg-[#8C359E] p-8 text-white md:flex">
          <Link to="/" search={{ category: undefined, q: undefined }} aria-label="LocalShore home">
            <img
              src="/assets/localshore-logo.png"
              alt="LocalShore"
              className="h-14 w-auto object-contain"
            />
          </Link>
          <div>
            <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
              Local shops, close to home
            </span>
            <h1 className="mt-5 text-3xl font-bold leading-tight">
              Your neighbourhood is one step away.
            </h1>
            <p className="mt-3 text-sm text-white/85">
              Sign in with your mobile number to shop locally, follow orders, and talk to shops.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-white/85">
            <ShieldCheck className="h-4 w-4" />
            {DEMO_PHONE_AUTH ? "Demo preview · no SMS required" : "Secure SMS verification"}
          </div>
        </aside>
        <section className="p-6 sm:p-10">
          <div className="flex items-center justify-between gap-3">
            <Link
              to="/"
              search={{ category: undefined, q: undefined }}
              className="text-sm font-medium text-[#8C359E]"
            >
              <ArrowLeft className="mr-1 inline h-4 w-4" />
              Back
            </Link>
            <img
              src="/assets/localshore-logo.png"
              alt="LocalShore"
              className="h-10 w-auto object-contain md:hidden"
            />
          </div>
          <div className="mt-12 max-w-md">
            <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-[#F3E8FF] text-[#8C359E]">
              <Phone className="h-6 w-6" />
            </div>
            <h2 className="text-2xl font-bold text-[#0F172A]">
              {step === "phone" ? "Continue with your phone" : "Verify your number"}
            </h2>
            <p className="mt-2 text-sm text-[#64748B]">
              {step === "phone"
                ? DEMO_PHONE_AUTH
                  ? "Enter a mobile number to try the demo login. No SMS will be sent."
                  : "Enter your mobile number. We’ll send a one-time code by SMS."
                : DEMO_PHONE_AUTH
                  ? `Use the demo code below for ${fullPhone}.`
                  : `Enter the ${OTP_LENGTH}-digit code sent to ${fullPhone}.`}
            </p>
            {step === "phone" ? (
              <form onSubmit={sendCode} className="mt-7 space-y-4">
                <label
                  htmlFor="phone-number"
                  className="block text-sm font-semibold text-[#0F172A]"
                >
                  Mobile number
                </label>
                <div className="flex overflow-hidden rounded-xl border border-[#E2E8F0] focus-within:border-[#B067C0] focus-within:ring-2 focus-within:ring-[#B067C0]/20">
                  <input
                    aria-label="Country code"
                    inputMode="tel"
                    value={countryCode}
                    onChange={(e) =>
                      setCountryCode(e.target.value.replace(/[^+\d]/g, "").slice(0, 4))
                    }
                    className="w-16 border-r border-[#E2E8F0] bg-[#F8FAFC] px-3 py-3 text-sm font-semibold outline-none"
                  />
                  <input
                    id="phone-number"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    placeholder="Enter mobile number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 14))}
                    className="min-w-0 flex-1 px-4 py-3 text-base outline-none"
                    autoFocus
                  />
                </div>
                {error && (
                  <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
                    {error}
                  </p>
                )}
                <button
                  disabled={busy || phone.length < 6}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#A83DBB] px-5 py-3 font-semibold text-white hover:bg-[#8C359E] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <ArrowRight className="h-5 w-5" />
                  )}
                  {busy ? "Sending code…" : "Send verification code"}
                </button>
              </form>
            ) : (
              <form onSubmit={verifyCode} className="mt-7 space-y-5">
                {DEMO_PHONE_AUTH && (
                  <p className="rounded-xl border border-[#EADFF0] bg-[#F3E8FF] p-3 text-sm text-[#8C359E]">
                    Demo OTP: <strong className="font-mono">{DEMO_OTP}</strong>. This preview does
                    not access private account data.
                  </p>
                )}
                <div className="flex items-center justify-between rounded-xl bg-[#F3E8FF] px-4 py-3 text-sm">
                  <span>{fullPhone}</span>
                  <button
                    type="button"
                    onClick={editNumber}
                    className="font-semibold text-[#8C359E] hover:underline"
                  >
                    Edit number
                  </button>
                </div>
                <OtpInput
                  value={otp}
                  onChange={setOtp}
                  disabled={busy}
                  aria-label="SMS verification code"
                />
                {error && (
                  <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
                    {error}
                  </p>
                )}
                <button
                  disabled={busy || otp.length !== OTP_LENGTH}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#A83DBB] px-5 py-3 font-semibold text-white hover:bg-[#8C359E] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <ArrowRight className="h-5 w-5" />
                  )}
                  {busy ? "Verifying…" : "Verify and continue"}
                </button>
                <button
                  type="button"
                  onClick={() => void sendCode()}
                  disabled={busy || cooldown > 0}
                  className="w-full text-center text-sm font-semibold text-[#8C359E] disabled:text-[#94A3B8]"
                >
                  {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
                </button>
              </form>
            )}
            <p className="mt-8 text-xs text-[#64748B]">
              {DEMO_PHONE_AUTH
                ? "Demo login lasts for this browser session. Orders and private messages need real SMS verification."
                : "New to LocalShore? Your account is created when you verify your number."}
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
