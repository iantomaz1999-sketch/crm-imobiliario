import Logo from "@/components/logo";
import LoginForm from "./login-form";

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-brand-900 p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex justify-center">
          <Logo variant="light" layout="full" className="h-32 w-auto" />
        </div>
        <div className="rounded-2xl bg-white p-6 shadow-xl">
          <h1 className="mb-1 font-display text-xl font-semibold text-brand-900">Acesso da equipe</h1>
          <p className="mb-6 text-sm text-slate-500">Entre para ver seus leads, funis e imóveis.</p>
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
