"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { discoverHome, encryptSecret, ensureCrmCalendar, ICloudError } from "@/lib/icloud";
import { pullFromICloud, pushAllUpcoming, pushCompromisso, removeFromICloud } from "@/lib/agenda-sync";

function text(formData: FormData, key: string) {
  const v = formData.get(key);
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

/** "2026-12-20T14:30" digitado no horário de Brasília → ISO. */
function brDateTime(v: string | null) {
  if (!v) return null;
  const d = new Date(`${v.length === 10 ? `${v}T00:00` : v}:00-03:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

const PAGE = "/configuracoes/agenda";

/** Conecta a agenda do iCloud com o Apple ID e uma senha de app. */
export async function connectICloud(formData: FormData) {
  const { supabase, user } = await requireUser();
  const appleId = text(formData, "apple_id")?.toLowerCase();
  const password = text(formData, "app_password")?.replace(/\s+/g, "");
  if (!appleId || !password) redirect(`${PAGE}?erro=${encodeURIComponent("Preencha o Apple ID e a senha de app.")}`);
  // Senha de app da Apple: 16 letras, em 4 blocos de 4 (com ou sem hífens)
  if (!/^[a-z]{4}-?[a-z]{4}-?[a-z]{4}-?[a-z]{4}$/i.test(password)) {
    redirect(
      `${PAGE}?erro=${encodeURIComponent(
        "Isso não parece uma senha de app da Apple (16 letras no formato xxxx-xxxx-xxxx-xxxx). Se o navegador preencheu a senha sozinho, apague e cole a senha de app gerada em account.apple.com.",
      )}`,
    );
  }

  let message: string | null = null;
  try {
    const auth = { user: appleId, pass: password };
    const home = await discoverHome(auth);
    const calendar = await ensureCrmCalendar(auth, home);
    const { error } = await supabase.from("agenda_sync").upsert({
      user_id: user.id,
      icloud_user: appleId,
      icloud_password_enc: encryptSecret(password),
      icloud_home: home,
      icloud_calendar: calendar,
      last_pull_at: null,
      last_error: null,
    });
    if (error) throw new Error(error.message);
  } catch (err) {
    message = err instanceof ICloudError ? `${err.message} (Apple ID usado: ${appleId})` : `Não foi possível conectar: ${err instanceof Error ? err.message : err}`;
  }
  if (message) redirect(`${PAGE}?erro=${encodeURIComponent(message)}`);

  await pushAllUpcoming(supabase);
  await pullFromICloud(supabase, { force: true });
  revalidatePath("/agenda");
  redirect(`${PAGE}?ok=1`);
}

export async function disconnectICloud() {
  const { supabase, user } = await requireUser();
  await supabase
    .from("agenda_sync")
    .update({ icloud_user: null, icloud_password_enc: null, icloud_home: null, icloud_calendar: null, last_pull_at: null, last_error: null })
    .eq("user_id", user.id);
  // Os compromissos que vieram do iPhone deixam de aparecer no CRM
  await supabase.from("calendar_events").delete().eq("origin", "iphone");
  await supabase.from("visits").update({ icloud_href: null }).not("icloud_href", "is", null);
  await supabase.from("activities").update({ icloud_href: null }).not("icloud_href", "is", null);
  await supabase.from("calendar_events").update({ icloud_href: null, icloud_key: null }).eq("origin", "crm");
  revalidatePath(PAGE);
  revalidatePath("/agenda");
}

/** Troca o link de assinatura (o antigo para de funcionar). */
export async function resetFeedToken() {
  const { supabase, user } = await requireUser();
  const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
  await supabase.from("agenda_sync").update({ feed_token: token }).eq("user_id", user.id);
  revalidatePath(PAGE);
}

/** Abre a Agenda lendo o iPhone na hora e mostrando o que veio. */
export async function syncNow() {
  await requireUser();
  revalidatePath("/agenda");
  redirect(`/agenda?ler=${Date.now()}`);
}

export async function createCompromisso(formData: FormData) {
  const { supabase } = await requireUser();
  const title = text(formData, "title");
  const allDay = formData.get("all_day") === "on";
  const startsAt = brDateTime(text(formData, "starts_at"));
  if (!title || !startsAt) return;
  const minutes = Number(text(formData, "duration") ?? 60) || 60;
  const endsAt = allDay ? null : new Date(new Date(startsAt).getTime() + minutes * 60000).toISOString();
  const { data, error } = await supabase
    .from("calendar_events")
    .insert({ title, starts_at: startsAt, ends_at: endsAt, all_day: allDay, location: text(formData, "location"), notes: text(formData, "notes") })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  after(() => pushCompromisso(supabase, data.id));
  revalidatePath("/agenda");
}

export async function deleteCompromisso(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  if (!id) return;
  // Compromissos vindos do iPhone se editam no próprio iPhone (podem ser eventos que se repetem)
  const { data } = await supabase.from("calendar_events").select("icloud_href").eq("id", id).eq("origin", "crm").maybeSingle();
  if (!data) return;
  await supabase.from("calendar_events").delete().eq("id", id);
  if (data?.icloud_href) after(() => removeFromICloud(supabase, data.icloud_href));
  revalidatePath("/agenda");
}
