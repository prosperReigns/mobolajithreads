"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type AuthFormProps = { mode: "register" | "login" | "admin"; };

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isRegister = mode === "register";
  const isAdmin = mode === "admin";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (isRegister && password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(isAdmin ? "/api/admin/login" : isRegister ? "/api/auth/register" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isRegister ? { fullName, email, phone, password } : { email, password }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "Something went wrong. Please try again.");
        return;
      }
      router.replace(isAdmin ? "/admin" : "/account");
      router.refresh();
    } catch {
      setError("We could not connect to the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const inputClass = "w-full border border-[#d8d0c3] bg-[#fffefa] px-4 py-3 text-sm text-[#24231f] outline-none transition focus:border-[#a77a43]";
  return (
    <form onSubmit={submit} className="mx-auto w-full max-w-[480px] space-y-5 text-left">
      {isRegister && <label className="block space-y-2"><span className="text-xs uppercase tracking-widest text-[#77736b]">Full name</span><input className={inputClass} autoComplete="name" required minLength={2} maxLength={100} value={fullName} onChange={e=>setFullName(e.target.value)} /></label>}
      <label className="block space-y-2"><span className="text-xs uppercase tracking-widest text-[#77736b]">Email address</span><input className={inputClass} type="email" autoComplete="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} /></label>
      {isRegister && <label className="block space-y-2"><span className="text-xs uppercase tracking-widest text-[#77736b]">Phone number</span><input className={inputClass} type="tel" autoComplete="tel" required minLength={7} maxLength={24} value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+234..." /></label>}
      <label className="block space-y-2"><span className="text-xs uppercase tracking-widest text-[#77736b]">Password</span><input className={inputClass} type="password" autoComplete={isRegister ? "new-password" : "current-password"} required minLength={isRegister ? 10 : 1} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} /></label>
      {isRegister && <label className="block space-y-2"><span className="text-xs uppercase tracking-widest text-[#77736b]">Confirm password</span><input className={inputClass} type="password" autoComplete="new-password" required minLength={10} maxLength={128} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} /></label>}
      {error && <p role="alert" className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      <button className="button w-full disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={busy}>{busy ? "Please wait…" : isRegister ? "Create account" : isAdmin ? "Administrator sign in" : "Sign in"}</button>
      {!isAdmin && <p className="text-center text-sm text-[#77736b]">{isRegister ? "Already have an account? " : "New to Mobolaji Threads? "}<Link className="font-semibold text-[#8b6335] underline underline-offset-4" href={isRegister ? "/account/login" : "/account/register"}>{isRegister ? "Sign in" : "Create an account"}</Link></p>}
    </form>
  );
}
