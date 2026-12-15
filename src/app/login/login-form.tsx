"use client";

import { useActionState, useState } from "react";
import { signIn, signUp } from "@/app/actions/auth";

export default function LoginForm() {
  const [mode, setMode] = useState<"entrar" | "cadastrar">("entrar");
  const [state, action, pending] = useActionState(mode === "entrar" ? signIn : signUp, undefined);

  return (
    <form action={action} className="space-y-4">
      {mode === "cadastrar" && (
        <div>
          <label className="label" htmlFor="full_name">Nome</label>
          <input className="input" id="full_name" name="full_name" required />
        </div>
      )}
      <div>
        <label className="label" htmlFor="email">E-mail</label>
        <input className="input" id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <label className="label" htmlFor="password">Senha</label>
        <input
          className="input"
          id="password"
          name="password"
          type="password"
          minLength={6}
          autoComplete={mode === "entrar" ? "current-password" : "new-password"}
          required
        />
      </div>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state?.message && <p className="text-sm text-green-700">{state.message}</p>}
      <button className="btn w-full" disabled={pending}>
        {pending ? "Aguarde..." : mode === "entrar" ? "Entrar" : "Criar conta"}
      </button>
      <button
        type="button"
        className="w-full text-center text-sm text-slate-500 underline"
        onClick={() => setMode(mode === "entrar" ? "cadastrar" : "entrar")}
      >
        {mode === "entrar" ? "Criar uma conta" : "Já tenho conta"}
      </button>
    </form>
  );
}
