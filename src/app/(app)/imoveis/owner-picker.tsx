"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createOwner, searchOwners, type OwnerSummary } from "@/app/actions/owners";

export type OwnerDraft = {
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  lead_id?: string | null;
};

/**
 * Escolhe o proprietário do imóvel entre os já cadastrados, ou cadastra um novo
 * ali mesmo, sem sair do cadastro do imóvel. Grava o id no campo escondido "owner_id".
 */
export default function OwnerPicker({
  initial,
  draft,
}: {
  initial?: OwnerSummary | null;
  draft?: OwnerDraft | null;
}) {
  const [selected, setSelected] = useState<OwnerSummary | null>(initial ?? null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<OwnerSummary[]>([]);
  const [open, setOpen] = useState(false);
  const [searching, startSearch] = useTransition();
  const [creating, setCreating] = useState(!initial && !!draft?.name);
  const [notice, setNotice] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || selected) return;
    const t = setTimeout(() => {
      startSearch(async () => setResults(await searchOwners(query)));
    }, 250);
    return () => clearTimeout(t);
  }, [query, open, selected]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  function choose(o: OwnerSummary, note: string | null = null) {
    setSelected(o);
    setNotice(note);
    setOpen(false);
    setCreating(false);
    setQuery("");
  }

  return (
    <div ref={boxRef} className="space-y-3">
      <input type="hidden" name="owner_id" value={selected?.id ?? ""} />

      {selected ? (
        <div className="flex flex-wrap items-start gap-3 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200">
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-medium">{selected.name}</p>
            <p className="text-slate-600">
              {[selected.phone, selected.email, selected.document].filter(Boolean).join(" · ") || "Sem contato cadastrado"}
            </p>
          </div>
          <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => { setSelected(null); setNotice(null); setOpen(true); }}>
            Trocar
          </button>
          <button type="button" className="btn-ghost px-2 py-1 text-xs text-red-600" onClick={() => { setSelected(null); setNotice(null); }}>
            Desvincular
          </button>
          {notice && <p className="w-full text-xs text-slate-600">{notice}</p>}
        </div>
      ) : creating ? (
        <NewOwnerForm
          draft={draft ?? { name: query }}
          onCancel={() => setCreating(false)}
          onCreated={choose}
        />
      ) : (
        <div className="relative">
          <label className="label">Buscar proprietário cadastrado</label>
          <input
            className="input"
            placeholder="Nome, WhatsApp, e-mail ou CPF"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }}
            autoComplete="off"
          />
          {open && (
            <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg bg-white shadow-lg ring-1 ring-slate-200">
              {searching && results.length === 0 && <p className="px-3 py-2 text-sm text-slate-500">Buscando...</p>}
              {!searching && results.length === 0 && (
                <p className="px-3 py-2 text-sm text-slate-500">
                  {query ? "Nenhum proprietário encontrado." : "Nenhum proprietário cadastrado ainda."}
                </p>
              )}
              <ul className="max-h-64 overflow-y-auto">
                {results.map((o) => (
                  <li key={o.id}>
                    <button
                      type="button"
                      className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-100"
                      onClick={() => choose(o)}
                    >
                      <span className="font-medium">{o.name}</span>
                      {(o.phone || o.email) && (
                        <span className="ml-2 text-slate-500">{[o.phone, o.email].filter(Boolean).join(" · ")}</span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="block w-full border-t border-slate-200 px-3 py-2 text-left text-sm font-medium text-emerald-700 hover:bg-emerald-50"
                onClick={() => { setCreating(true); setOpen(false); }}
              >
                + Cadastrar novo proprietário{query ? ` "${query}"` : ""}
              </button>
            </div>
          )}
          {!open && (
            <button type="button" className="mt-2 text-sm font-medium text-emerald-700 hover:underline" onClick={() => setCreating(true)}>
              + Cadastrar novo proprietário
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Formulário do novo proprietário. Não usa <form> porque já está dentro do formulário
 * do imóvel: lê os campos pelo estado e salva com a ação do servidor.
 */
function NewOwnerForm({
  draft,
  onCancel,
  onCreated,
}: {
  draft: OwnerDraft;
  onCancel: () => void;
  onCreated: (o: OwnerSummary, note: string | null) => void;
}) {
  const [name, setName] = useState(draft.name ?? "");
  const [phone, setPhone] = useState(draft.phone ?? "");
  const [email, setEmail] = useState(draft.email ?? "");
  const [document, setDocument] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  function save() {
    setError(null);
    startSaving(async () => {
      const res = await createOwner({ name, phone, email, document, notes, lead_id: draft.lead_id ?? undefined });
      if ("error" in res) {
        setError(res.error);
        return;
      }
      onCreated(
        res.owner,
        res.existing ? "Já existia um proprietário com esse contato, então vinculei ao cadastro dele." : "Proprietário cadastrado e vinculado.",
      );
    });
  }

  // Enter num campo do proprietário salva o proprietário, não o imóvel
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && (e.target as HTMLElement).tagName !== "TEXTAREA") {
      e.preventDefault();
      save();
    }
  }

  return (
    <div className="space-y-3 rounded-lg bg-emerald-50/60 p-3 ring-1 ring-emerald-200" onKeyDown={onKeyDown}>
      <p className="text-sm font-medium">Novo proprietário</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Nome *</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </div>
        <div>
          <label className="label">WhatsApp</label>
          <input className="input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div>
          <label className="label">E-mail</label>
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="label">CPF ou CNPJ</label>
          <input className="input" value={document} onChange={(e) => setDocument(e.target.value)} />
        </div>
      </div>
      <div>
        <label className="label">Observações sobre o proprietário</label>
        <textarea className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn-accent" onClick={save} disabled={saving || !name.trim()}>
          {saving ? "Salvando..." : "Salvar e vincular"}
        </button>
        <button type="button" className="btn-ghost" onClick={onCancel} disabled={saving}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
