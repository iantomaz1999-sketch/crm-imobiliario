import LoginForm from "./login-form";

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h1 className="mb-1 text-xl font-semibold">CRM Imobiliário</h1>
        <p className="mb-6 text-sm text-slate-500">Entre com sua conta da equipe.</p>
        <LoginForm />
      </div>
    </main>
  );
}
