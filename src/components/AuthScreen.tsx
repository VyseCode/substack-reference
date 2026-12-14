"use client";

import { useState } from "react";
import type { User } from "@/components/types";
import { Button, Field, TextInput } from "@/components/ui/primitives";
import { apiPost } from "@/components/api";

export function AuthScreen({ onAuthed, notify }: { onAuthed: (u: User) => void; notify: (msg: string, tone?: "success" | "error" | "info") => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<"reader" | "author">("reader");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setBusy(true);
    setError("");
    try {
      if (mode === "register") {
        const data = await apiPost<{ user: User }>("/api/auth/register", { email, password, name, role });
        onAuthed(data.user);
        notify(`Welcome to Stackpost, ${data.user.name.split(" ")[0]}`);
      } else {
        const data = await apiPost<{ user: User }>("/api/auth/login", { email, password });
        onAuthed(data.user);
        notify(`Welcome back, ${data.user.name.split(" ")[0]}`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-accent font-serif text-2xl font-bold text-white" aria-hidden>
            S
          </div>
          <h1 className="font-serif text-[28px] font-bold">Stackpost</h1>
          <p className="mt-1 text-sm text-text-secondary">Read and publish independent newsletters.</p>
        </div>

        <div className="rounded-xl border border-border-subtle bg-bg-panel p-6 shadow-sm">
          <div className="mb-5 grid grid-cols-2 rounded-lg bg-bg-hover p-1" role="tablist" aria-label="Sign in or register">
            <button type="button" role="tab" aria-selected={mode === "login"} onClick={() => setMode("login")} className={`rounded-md py-2 text-sm font-medium ${mode === "login" ? "bg-bg-panel shadow-sm" : "text-text-secondary"}`}>Sign in</button>
            <button type="button" role="tab" aria-selected={mode === "register"} onClick={() => setMode("register")} className={`rounded-md py-2 text-sm font-medium ${mode === "register" ? "bg-bg-panel shadow-sm" : "text-text-secondary"}`}>Register</button>
          </div>

          <form
            className="space-y-4"
            onSubmit={(e) => { e.preventDefault(); void submit(); }}
          >
            {mode === "register" ? (
              <>
                <Field label="Name" htmlFor="auth-name">
                  <TextInput id="auth-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Your name" required />
                </Field>
                <Field label="I am a…" htmlFor="auth-role">
                  <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Account type">
                    <button type="button" role="radio" aria-checked={role === "reader"} onClick={() => setRole("reader")} className={`rounded-md border px-3 py-2.5 text-sm font-medium ${role === "reader" ? "border-accent bg-accent-soft text-accent" : "border-border-strong text-text-secondary"}`}>Reader</button>
                    <button type="button" role="radio" aria-checked={role === "author"} onClick={() => setRole("author")} className={`rounded-md border px-3 py-2.5 text-sm font-medium ${role === "author" ? "border-accent bg-accent-soft text-accent" : "border-border-strong text-text-secondary"}`}>Author</button>
                  </div>
                </Field>
              </>
            ) : null}
            <Field label="Email" htmlFor="auth-email">
              <TextInput id="auth-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.test" required />
            </Field>
            <Field label="Password" htmlFor="auth-password" hint={mode === "register" ? "At least 8 characters." : undefined}>
              <TextInput id="auth-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "register" ? "new-password" : "current-password"} required />
            </Field>
            {error ? <p className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">{error}</p> : null}
            <Button type="submit" className="w-full" loading={busy} size="lg">
              {mode === "register" ? "Create account" : "Sign in"}
            </Button>
          </form>

          <div className="mt-5 rounded-lg bg-bg-hover px-3.5 py-3 text-[13px] text-text-secondary">
            <p className="font-semibold text-text-primary">Demo accounts (seeded)</p>
            <p className="mt-1">Author: <span className="font-mono">author@stackpost.test</span> · Reader: <span className="font-mono">reader@stackpost.test</span> · Password: <span className="font-mono">Demo1234!</span></p>
          </div>
        </div>
        <p className="mt-4 text-center text-[12px] text-text-muted">
          Stackpost is a fictional reference brand inspired by Substack — not affiliated with Substack.
        </p>
      </div>
    </div>
  );
}
