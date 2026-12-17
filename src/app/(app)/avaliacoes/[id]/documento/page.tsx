import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import PrintButton from "@/components/print-button";
import PtamMemory from "@/components/ptam-memory";
import type { Property } from "@/lib/types";
import { extensoReais } from "@/lib/ptam/extenso";
import { fieldText } from "@/lib/ptam/fields";
import { brDate, money2, nf, todayIso } from "@/lib/ptam/format";
import {
  AGE_LABELS,
  SANITIZE_LABELS,
  dataStr,
  isLandAppraisal,
  lifeOf,
  runCalculation,
  subjectAddress,
  subjectArea,
  type Appraisal,
  type AppraisalComparable,
  type AppraiserProfile,
} from "@/lib/ptam/model";
import {
  CONSERVATION,
  CONSERVATION_LABELS,
  CONSISTENCY,
  LIFE_TABLE,
  RH_ROWS,
  STREET_LEVEL,
  TOPOGRAPHY,
  rhTable,
  type Conservation,
} from "@/lib/ptam/tables";

/** Campo vazio aparece em amarelo, como no modelo .docx do projeto de avaliação. */
function Missing({ name }: { name: string }) {
  return <mark className="bg-yellow-200 px-1 print:bg-yellow-200">[{name}]</mark>;
}

function H({ n, children, level = 1 }: { n: string; children: React.ReactNode; level?: 1 | 2 | 3 }) {
  const cls = level === 1 ? "mt-6 break-after-avoid text-base font-bold uppercase" : level === 2 ? "mt-4 break-after-avoid font-semibold" : "mt-3 text-sm font-semibold";
  return (
    <h2 className={cls}>
      {n} {children}
    </h2>
  );
}

function KV({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <table className="my-2 w-full border-collapse text-sm">
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k} className="border border-slate-300">
            <th className="w-2/5 bg-slate-50 px-2 py-1 text-left font-medium">{k}</th>
            <td className="px-2 py-1">{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const P = ({ children }: { children: React.ReactNode }) => <p className="my-2 text-justify text-sm leading-relaxed">{children}</p>;

export default async function AppraisalDocumentPage({ params }: PageProps<"/avaliacoes/[id]/documento">) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const [{ data: a }, { data: comps }, { data: profile }] = await Promise.all([
    supabase.from("appraisals").select("*").eq("id", id).maybeSingle<Appraisal>(),
    supabase.from("appraisal_comparables").select("*").eq("appraisal_id", id).order("position").returns<AppraisalComparable[]>(),
    supabase.from("appraiser_profile").select("*").eq("id", 1).maybeSingle<AppraiserProfile>(),
  ]);
  if (!a) notFound();
  const { data: property } = a.property_id
    ? await supabase.from("properties").select("photos").eq("id", a.property_id).maybeSingle<Pick<Property, "photos">>()
    : { data: null };

  const d = a.data;
  const r = runCalculation(a, comps ?? []);
  const v = (k: string) => {
    const t = fieldText(k, d[k]);
    if (!t) return <Missing name={k} />;
    return /^\d{4}-\d{2}-\d{2}$/.test(t) ? brDate(t) : t;
  };
  const opt = (k: string, fallback = "—") => fieldText(k, d[k]) || fallback;
  const pv = profile ?? ({} as Partial<AppraiserProfile>);
  const av = (k: keyof AppraiserProfile, name: string) => (pv[k] ? String(pv[k]) : <Missing name={name} />);
  const hasCnai = !!pv.cnai;
  const judicial = a.doc_type !== "ptam";
  const assistant = a.doc_type === "parecer_assistente";
  const rent = a.purpose === "locacao";
  const finalidade = rent ? "locação" : "venda";
  const title = judicial
    ? assistant ? "Parecer Técnico de Assistente Técnico" : "Laudo Pericial de Avaliação"
    : hasCnai ? "Parecer Técnico de Avaliação Mercadológica" : "Parecer de Avaliação Mercadológica";
  const docWord = judicial ? (assistant ? "parecer" : "laudo") : "parecer";
  const refDate = a.reference_date ?? dataStr(d, "vistoria_data");
  const issued = a.issued_at ?? todayIso();
  const area = subjectArea(a);
  const land = isLandAppraisal(a);
  const landFromBuilt = a.method === "terreno_de_edificados";
  const photos = property?.photos ?? [];
  const used = (comps ?? []).filter((c) => !c.excluded);
  const conservation = d.conservacao_heidecke as Conservation | undefined;
  const factorsUsed = [
    used.some((c) => c.nature === "oferta") && `oferta (desconto de ${nf(Number(a.offer_discount), 0)}%)`,
    a.method === "direto" && !land && a.age_criterion !== "nenhum" && "idade e conservação (Ross-Heidecke, Abunahman 1999)",
    r.rows.some((x) => x.factors.some((f) => f.name.startsWith("Topografia") || f.name.startsWith("Nível"))) && "topografia e nível (IBAPE/SP 2005)",
    r.rows.some((x) => x.factors.some((f) => f.name.startsWith("Consistência"))) && "consistência (IBAPE/SP 2005)",
    ...[...new Set(used.flatMap((c) => (c.extra_factors ?? []).map((x) => x.name)))],
  ].filter(Boolean).join("; ");
  const adopted = r.adopted;
  const quesitos = d.quesitos ?? [];

  let n = 0; // numeração das seções
  const sec = () => String(++n);

  return (
    <div className="space-y-3 py-4 print:py-0">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-3 px-4 print:hidden">
        <Link href={`/avaliacoes/${a.id}?aba=calculo`} className="text-sm text-slate-500 hover:underline">← Voltar à avaliação</Link>
        <span className="text-xs text-slate-500">Campos em amarelo ainda estão vazios.</span>
        <div className="ml-auto">
          <PrintButton />
        </div>
      </div>

      <article className="mx-auto max-w-4xl bg-white p-8 text-slate-900 ring-1 ring-slate-200 print:p-0 print:ring-0">
        {/* Capa */}
        <section className="flex min-h-[80vh] flex-col items-center justify-center gap-4 text-center print:min-h-[95vh] print:break-after-page">
          <p className="text-sm uppercase tracking-widest text-slate-500">{judicial ? `Processo nº ${opt("processo_numero", "—")}` : `Nº ${a.number}`}</p>
          <h1 className="text-3xl font-bold">{title}</h1>
          {judicial && <p className="text-sm">{opt("processo_vara", "")} {opt("processo_comarca", "") && `— Comarca de ${opt("processo_comarca")}`}</p>}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photos[0] && <img src={photos[0].url} alt="Fachada" className="max-h-72 rounded object-cover" />}
          <p className="text-lg">{subjectAddress(d) || <Missing name="endereço" />}</p>
          {!judicial && <p className="text-sm">Solicitante: {v("solicitante_nome")}</p>}
          <p className="text-sm">
            Avaliador: {av("name", "avaliador_nome")} — Corretor de Imóveis, CRECI {av("creci", "avaliador_creci")}
            {hasCnai && `, CNAI ${pv.cnai}`}
          </p>
          <p className="text-sm">{pv.default_city ?? "São José do Rio Preto/SP"}, {brDate(issued)}</p>
        </section>

        {judicial && !assistant && (
          <P>
            Excelentíssimo(a) Senhor(a) Doutor(a) Juiz(a) de Direito da {v("processo_vara")} da Comarca de {v("processo_comarca")}.
            {" "}{av("name", "avaliador_nome")}, Corretor de Imóveis, perito nomeado nos autos da ação de {v("processo_acao")} nº{" "}
            {v("processo_numero")}, movida por {v("autor_nome")} em face de {v("reu_nome")}, vem apresentar o seu laudo pericial.
          </P>
        )}

        {/* 1 */}
        {judicial ? (
          <>
            <H n={sec()}>Processo e partes</H>
            <KV
              rows={[
                ["Processo", v("processo_numero")],
                ["Vara / comarca", <>{v("processo_vara")} — {v("processo_comarca")}</>],
                ["Ação", v("processo_acao")],
                ["Autor(es)", v("autor_nome")],
                ["Réu(s)", v("reu_nome")],
                ...(d.outras_partes ? ([["Outras partes", opt("outras_partes")]] as [string, React.ReactNode][]) : []),
                assistant
                  ? ["Parte representada / perito do juízo", <>{v("parte_representada")} / {v("perito_nome")}</>]
                  : ["Nomeação", v("decisao_nomeacao")],
                ...(!assistant && d.assistentes_tecnicos ? ([["Assistentes técnicos", opt("assistentes_tecnicos")]] as [string, React.ReactNode][]) : []),
              ]}
            />
          </>
        ) : (
          <>
            <H n={sec()}>Identificação do solicitante</H>
            <KV
              rows={[
                ["Solicitante", v("solicitante_nome")],
                ["CPF/CNPJ", v("solicitante_cpf_cnpj")],
                ...(d.solicitante_endereco ? ([["Endereço", opt("solicitante_endereco")]] as [string, React.ReactNode][]) : []),
              ]}
            />
          </>
        )}

        {/* 2 */}
        <H n={sec()}>{judicial ? "Objeto e finalidade" : "Finalidade do PTAM"}</H>
        {judicial && (
          <>
            <H n={`${n}.1`} level={2}>Objeto da perícia (art. 473, I)</H>
            <P>{v("objeto_pericia")}</P>
          </>
        )}
        <H n={`${n}.${judicial ? 2 : 1}`} level={2}>Finalidade</H>
        <P>
          O presente trabalho tem por finalidade determinar o <strong>valor de mercado para {finalidade}</strong> do imóvel descrito no item 3.
          Entende-se por valor de mercado, conforme a ABNT NBR 14653-1, a quantia mais provável pela qual se negociaria voluntária e
          conscientemente um bem, numa data de referência, dentro das condições do mercado vigente.
        </P>
        <H n={`${n}.${judicial ? 3 : 2}`} level={2}>Objetivo da avaliação e data de referência</H>
        <P>
          Objetivo: <strong>{judicial && !d.objetivo ? `instruir o processo nº ${opt("processo_numero")}` : v("objetivo")}</strong>. Data da vistoria:{" "}
          <strong>{v("vistoria_data")}</strong>. Data de referência do valor: <strong>{refDate ? brDate(refDate) : <Missing name="data_referencia" />}</strong>.
        </P>
        <H n={`${n}.${judicial ? 4 : 3}`} level={2}>Competência e base normativa</H>
        <P>
          Este {docWord} é elaborado por Corretor de Imóveis regularmente inscrito no CRECI, com fundamento no art. 3º da Lei nº 6.530/1978,
          na Resolução-COFECI nº 1.066/2007 e no Ato Normativo COFECI nº 001/2011, que disciplinam o Parecer Técnico de Avaliação
          Mercadológica, o Cadastro Nacional de Avaliadores Imobiliários (CNAI) e o Selo Certificador. A competência do Corretor de Imóveis
          para avaliar imóveis foi confirmada pelo TRF da 1ª Região (processo nº 0010520-92.2007.4.01.3400, 7ª Turma, acórdão de
          23/07/2010). Em processos judiciais, o art. 156, § 1º, do CPC admite como perito o profissional legalmente habilitado.
        </P>
        <P>
          Como referência técnica, foram adotados os procedimentos da ABNT NBR 14653-1 e da ABNT NBR 14653-2 (imóveis urbanos), de
          observância voluntária para o Corretor de Imóveis, para conferir maior robustez técnica ao trabalho. O avaliador observa o Código
          de Ética Profissional (Resolução-COFECI nº 326/1992) e declara não haver impedimento ou suspeição em relação às partes (arts. 144 e
          145 do CPC).
        </P>
        <H n={`${n}.${judicial ? 5 : 4}`} level={2}>{judicial ? "Pressupostos, ressalvas e limites da designação (art. 473, § 2º)" : "Pressupostos, ressalvas e fatores limitantes"}</H>
        <ul className="my-2 list-disc space-y-1 pl-6 text-justify text-sm">
          <li>A documentação fornecida foi considerada verdadeira e suficiente. O imóvel foi avaliado como livre e desembaraçado, salvo o que constar no item 5.3.</li>
          <li>As áreas e medidas são as da matrícula, do cadastro municipal e dos documentos apresentados. Não foi feito levantamento topográfico nem medição.</li>
          <li>A vistoria foi visual e não destrutiva. O avaliador não se responsabiliza por vícios ocultos não aparentes na data da vistoria.</li>
          <li>Os dados de mercado foram obtidos junto às fontes identificadas no item 4.1 e tidos como prestados de boa-fé.</li>
          <li>O valor refere-se à data de referência e às condições de mercado nela vigentes.</li>
          <li>Débitos de tributos, taxas ou condomínio não alteram o valor de mercado, mas alteram o preço da transação.</li>
          <li>Não foram considerados bens móveis, equipamentos, fundo de comércio ou passivos ambientais não aparentes.</li>
          <li>Este {docWord} destina-se exclusivamente à finalidade e ao objetivo indicados. Seu resultado é sigiloso e é vedada a sua reprodução parcial.</li>
          {judicial && <li>O trabalho se limita ao objeto da designação, sem emissão de opinião pessoal que exceda o exame técnico. {opt("limites_especificos", "")}</li>}
          {d.ressalvas_especificas && <li>Ressalvas específicas: {opt("ressalvas_especificas")}</li>}
          {/externa/i.test(String(d.vistoria_tipo ?? "")) && (
            <li>A vistoria foi apenas externa{d.vistoria_justificativa ? `: ${opt("vistoria_justificativa")}` : ""}. As características internas foram obtidas de declarações e documentos.</li>
          )}
        </ul>

        {/* 3 */}
        <H n={sec()}>Identificação e caracterização do imóvel</H>
        <H n={`${n}.1`} level={2}>Situação e localização</H>
        <KV
          rows={[
            ["Tipo e uso", <>{v("imovel_tipo")} — {v("imovel_uso")}</>],
            ["Logradouro e número", <>{v("end_logradouro")}, nº {v("end_numero")}</>],
            ["Complemento", opt("end_complemento")],
            ["Bairro", v("end_bairro")],
            ["Município / UF", <>{v("end_municipio")} / {v("end_uf")}</>],
            ["CEP", v("end_cep")],
            ...(d.condominio_nome ? ([["Condomínio", opt("condominio_nome")]] as [string, React.ReactNode][]) : []),
            ["Coordenadas", opt("coordenadas")],
          ]}
        />
        {d.coordenadas && (
          <p className="text-xs print:hidden">
            <a className="underline" target="_blank" href={`https://www.google.com/maps?q=${encodeURIComponent(String(d.coordenadas))}`}>Abrir no mapa</a> para copiar a imagem de localização.
          </p>
        )}
        <H n={`${n}.2`} level={2}>Matrícula, cartório e proprietário</H>
        <KV
          rows={[
            ["Matrícula nº", v("matricula_numero")],
            ["Cartório", v("matricula_cartorio")],
            ["Proprietário", v("proprietario_nome")],
            ["Inscrição municipal (IPTU)", v("inscricao_iptu")],
          ]}
        />
        <H n={`${n}.3`} level={2}>Áreas, dimensões e confrontações</H>
        <KV
          rows={[
            ["Área do terreno", d.area_terreno ? `${nf(Number(d.area_terreno))} m²` : "—"],
            ["Área construída", d.area_construida ? `${nf(Number(d.area_construida))} m²` : "—"],
            ...(["area_privativa", "area_comum", "area_total"] as const)
              .filter((k) => d[k])
              .map((k) => [{ area_privativa: "Área privativa", area_comum: "Área de uso comum", area_total: "Área real total" }[k], `${nf(Number(d[k]))} m²`] as [string, React.ReactNode]),
            ...(d.fracao_ideal ? ([["Fração ideal", opt("fracao_ideal")]] as [string, React.ReactNode][]) : []),
            ["Testada / profundidade", `${d.testada ? `${nf(Number(d.testada))} m` : "—"} / ${d.profundidade ? `${nf(Number(d.profundidade))} m` : "—"}`],
            ["Medidas perimétricas e confrontações", v("confrontacoes")],
          ]}
        />
        <H n={`${n}.4`} level={2}>Características e infraestrutura do logradouro e da região</H>
        <P>{v("regiao_descricao")}</P>
        <KV
          rows={[
            ["Infraestrutura e serviços públicos", v("infraestrutura")],
            ["Elementos valorizantes", opt("valorizantes", "Não identificados")],
            ["Elementos desvalorizantes", opt("desvalorizantes", "Não identificados")],
          ]}
        />
        <H n={`${n}.5`} level={2}>Vistoria e descrição detalhada do imóvel</H>
        <KV
          rows={[
            ["Data da vistoria", v("vistoria_data")],
            ["Tipo de vistoria", v("vistoria_tipo")],
            ["Acompanhada por", opt("vistoria_acompanhante")],
            ["Posição / topografia", <>{opt("posicao_terreno")} / {opt("topografia")}</>],
            ["Nível da rua / consistência", <>{opt("nivel_rua")} / {opt("consistencia")}</>],
            ["Ocupação", opt("ocupacao")],
            ...(!land
              ? ([
                  ["Padrão construtivo", v("padrao_construtivo")],
                  ["Estado de conservação (Heidecke)", conservation ? `${conservation} — ${CONSERVATION_LABELS[conservation]}` : <Missing name="conservacao_heidecke" />],
                  ["Idade real / aparente", `${opt("idade_real")} / ${opt("idade_aparente")} anos`],
                  ["Vida útil de referência", `${lifeOf(a)} anos (Abunahman, 1999)`],
                  ["Dormitórios / suítes", `${opt("dormitorios")} / ${opt("suites")}`],
                  ["Banheiros / lavabos / vagas", `${opt("banheiros")} / ${opt("lavabos")} / ${opt("vagas")}`],
                  ["Acabamentos", v("acabamentos")],
                  ["Instalações", opt("instalacoes")],
                  ["Lazer e equipamentos", opt("lazer_equipamentos")],
                  ["Patologias aparentes", opt("patologias", "Não foram constatadas")],
                ] as [string, React.ReactNode][])
              : []),
            ["Aproveitamento econômico", v("aproveitamento_economico")],
            ["Divergências com a matrícula", opt("divergencias_matricula", "Não foram constatadas")],
          ]}
        />
        {!land && (
          <>
            <p className="mt-2 text-sm font-semibold">Descrição dos ambientes</p>
            <P>{v("descricao_ambientes")}</P>
          </>
        )}
        <H n={`${n}.6`} level={2}>Relatório fotográfico</H>
        <P>Fotos da vistoria de <strong>{v("vistoria_data")}</strong>.{d.fotos_link ? <> Pasta completa: {opt("fotos_link")}</> : null}</P>
        {photos.length ? (
          <div className="grid grid-cols-2 gap-3">
            {photos.slice(0, 12).map((ph, i) => (
              <figure key={ph.path} className="break-inside-avoid text-center text-xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ph.url} alt={`Foto ${i + 1}`} className="aspect-[4/3] w-full rounded object-cover" />
                <figcaption>Foto {i + 1}</figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <P><Missing name="fotos: cadastre as fotos no imóvel ou anexe a pasta" /></P>
        )}
        <H n={`${n}.7`} level={2}>Diagnóstico do mercado</H>
        <P>
          O segmento do imóvel avaliando ({v("imovel_tipo")}, bairro {v("end_bairro")}) apresenta <strong>liquidez {v("mercado_liquidez")}</strong>.
          Oferta: {v("mercado_oferta")} Demanda: {v("mercado_demanda")} Tempo de absorção estimado: {v("mercado_tempo_venda")}.
        </P>
        <P>
          O desconto entre o preço anunciado e o negociado foi estimado em <strong>{nf(Number(a.offer_discount), 0)}%</strong>. Justificativa:{" "}
          {v("justificativa_oferta")} Fontes: {v("mercado_fonte")}.
        </P>
        {judicial && (
          <>
            <H n={`${n}.8`} level={2}>Diligências e documentos (art. 473, § 3º)</H>
            <KV
              rows={[
                ["Comunicação às partes", v("comunicacao_partes")],
                ["Diligências", v("diligencias")],
                ["Documentos consultados", v("documentos_consultados")],
              ]}
            />
          </>
        )}

        {/* 4 */}
        <H n={sec()}>Pesquisa de imóveis comparandos — Método Comparativo Direto de Dados de Mercado</H>
        <H n={`${n}.0`} level={2}>Método e procedimentos adotados</H>
        <P>
          Método adotado: <strong>Método Comparativo Direto de Dados de Mercado, com tratamento por fatores</strong>. Ele identifica o valor de
          mercado pelo tratamento técnico dos atributos de imóveis semelhantes que formam uma amostra representativa do mercado. Foi
          escolhido por haver, na região, dados suficientes e assemelhados ao avaliando, sendo o método preferencial da ABNT NBR 14653.
          Procedimentos: (1) vistoria; (2) pesquisa de imóveis do mesmo tipo, uso e região, priorizando transações recentes e, na falta
          delas, ofertas; (3) homogeneização por fatores; (4) saneamento; (5) valor unitário médio e valor de mercado; (6) especificação.
        </P>
        {judicial && (
          <P>
            O método é o predominantemente aceito pelos especialistas da área (art. 473, III): é o preferencial da ABNT NBR 14653-1 e 14653-2
            sempre que há dados de mercado, e a tabela de Ross-Heidecke e os fatores do IBAPE/SP são de uso consagrado na engenharia de
            avaliações.
          </P>
        )}
        {a.method !== "direto" && (
          <P>
            {a.method === "terreno_mais_construcao"
              ? "Como a amostra é formada por terrenos, o valor do terreno do avaliando foi obtido pela média homogeneizada e somado ao custo de reedição da construção, "
              : "Como o avaliando é terreno e os referenciais são edificados, foi subtraído do preço de cada referencial o custo de reedição da sua construção, "}
            estimado pelo CUB/m² do Sinduscon-SP, projeto-padrão <strong>{a.cub_standard ?? <Missing name="cub_padrao" />}</strong>, mês{" "}
            <strong>{a.cub_month ?? <Missing name="cub_mes" />}</strong>, <strong>{a.cub_value ? money2(Number(a.cub_value)) : <Missing name="cub_valor" />}</strong>{" "}
            (sem desoneração, ABNT NBR 12721:2006), depreciado pela tabela de Ross-Heidecke pela idade real e pelo estado de conservação. O CUB
            não inclui fundações especiais, elevadores, equipamentos, piscinas, projetos, impostos nem BDI, o que tende a subestimar o custo de
            reedição.
          </P>
        )}
        <H n={`${n}.1`} level={2}>Identificação dos imóveis da amostra e fontes</H>
        <P>Foram coletados <strong>{r.nTotal}</strong> dados de mercado:</P>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border border-slate-300 bg-slate-50 text-left">
                <th className="px-1">Ref.</th>
                <th className="px-1">Endereço / bairro</th>
                <th className="px-1 text-right">Área (m²)</th>
                <th className="px-1 text-right">Idade</th>
                <th className="px-1">Cons.</th>
                <th className="px-1 text-right">Preço</th>
                <th className="px-1">Natureza</th>
                <th className="px-1">Data</th>
                <th className="px-1">Fonte e contato</th>
              </tr>
            </thead>
            <tbody>
              {used.map((c) => {
                const label = r.rows.find((x) => x.id === c.id)?.label;
                return (
                  <tr key={c.id} className="border border-slate-300 align-top">
                    <td className="px-1">{label}</td>
                    <td className="px-1">{[c.address, c.neighborhood].filter(Boolean).join(" — ")}{c.type && <span className="block text-slate-500">{c.type}</span>}</td>
                    <td className="px-1 text-right">
                      {nf(c.area)}
                      {landFromBuilt && c.built_area ? <span className="block text-slate-500">constr. {nf(Number(c.built_area))}</span> : null}
                    </td>
                    <td className="px-1 text-right">{c.age ?? "—"}</td>
                    <td className="px-1">{c.conservation ?? "—"}</td>
                    <td className="px-1 text-right">{money2(Number(c.price))}</td>
                    <td className="px-1">{c.nature === "oferta" ? "Oferta" : "Transação"}</td>
                    <td className="px-1">{brDate(c.ref_date)}</td>
                    <td className="break-all px-1">{[c.source, c.contact, c.link].filter(Boolean).join(" · ")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <H n={`${n}.2`} level={2}>Homogeneização dos itens da amostra</H>
        <H n={`${n}.2.1`} level={3}>Variáveis, critérios de enquadramento e escalas</H>
        <P>
          Os preços foram ajustados às características do avaliando, respondendo à pergunta: “qual seria o preço deste referencial se tivesse
          as características do avaliando?”. Fatores utilizados: {factorsUsed || "nenhum (amostra homogênea)"}.
        </P>
        <table className="my-2 w-full border-collapse text-xs">
          <thead>
            <tr className="border border-slate-300 bg-slate-50 text-left">
              <th className="px-1">Variável</th>
              <th className="px-1">Escala / critério</th>
              <th className="px-1">Fonte</th>
              <th className="px-1">Avaliando</th>
            </tr>
          </thead>
          <tbody>
            {([
              ["Natureza do dado (oferta)", "Preço anunciado × (1 − desconto). Não se aplica a transações.", "Pesquisa regional (3.7)", `Desconto de ${nf(Number(a.offer_discount), 0)}%`],
              ["Idade e conservação", `Ross-Heidecke: linha = % da vida útil; coluna = estado A a H. Critério: ${AGE_LABELS[a.age_criterion]}.`, "Abunahman (1999)", land ? "Não se aplica (terreno)" : `${conservation ?? "—"}; idade ${opt("idade_real", opt("idade_aparente"))} anos; vida útil ${lifeOf(a)} anos`],
              ["Padrão construtivo", "Econômico / simples / médio / fino / luxo", "Abunahman (1999); NBR 12721", opt("padrao_construtivo")],
              ["Topografia e nível", "Faixas de declive, aclive e nível em relação à rua (0,70 a 1,00)", "IBAPE/SP (2005)", `${opt("topografia")}; ${opt("nivel_rua")}`],
              ["Consistência", "Seco, região inundável, contíguo a córrego, inundável, alagado (0,60 a 1,00)", "IBAPE/SP (2005)", opt("consistencia")],
            ] as string[][]).map((row) => (
              <tr key={row[0]} className="border border-slate-300 align-top">
                {row.map((c, i) => <td key={i} className="px-1">{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        <H n={`${n}.2.2`} level={3}>Tratamento dos dados — memória de cálculo</H>
        <P>
          Ordem: (1) fator de oferta; (2) idade e conservação; (3) demais fatores; (4) divisão pela área; (5) saneamento; (6) média saneada.
          Fórmulas: oferta P × (1 − d); referencial mais novo P × (1 − K/100); mais velho P ÷ (1 − K/100); avaliando inferior P × f;
          referencial inferior P ÷ f.
        </P>
        <div className="overflow-x-auto">
          <PtamMemory result={r} landFromBuilt={landFromBuilt} />
        </div>
        <P>
          Saneamento: <strong>{SANITIZE_LABELS[a.sanitize]}</strong>. Permaneceram <strong>{r.nUsed}</strong> dados. Valor unitário médio saneado:{" "}
          <strong>{money2(r.mean)}/m²</strong>; desvio-padrão {money2(r.sd)}; coeficiente de variação {nf(r.cv, 2)}%.
        </P>

        {/* 5 */}
        <H n={sec()}>Determinação do valor de mercado do imóvel avaliando</H>
        <H n={`${n}.1`} level={2}>Valor calculado, intervalo e arredondamento</H>
        <KV
          rows={[
            ["Valor unitário médio saneado", `${money2(r.mean)}/m²`],
            ["Área considerada", area ? `${nf(area)} m²` : <Missing name="área do avaliando" />],
            ...(r.construction
              ? ([
                  ["Valor do terreno", money2(r.landValue)],
                  ["Construção depreciada", `${money2(r.construction.newCost)} × (1 − ${nf(r.construction.k)}%) = ${money2(r.construction.depreciated)}`],
                ] as [string, React.ReactNode][])
              : []),
            ["Valor calculado", money2(r.calculated)],
            ["Intervalo de confiança de 80% (unitário)", r.ic80 ? `${money2(r.ic80.min)} a ${money2(r.ic80.max)}` : "—"],
            ["Campo de arbítrio (±15%)", r.range ? `${money2(r.range.min)} a ${money2(r.range.max)}` : "—"],
            ["Valor adotado", <strong key="v">{money2(adopted)}{rent ? " por mês" : ""}</strong>],
            ["Diferença em relação ao calculado", `${nf(r.roundingPct)}%`],
          ]}
        />
        {d.justificativa_valor && <P>{opt("justificativa_valor")}</P>}
        <H n={`${n}.2`} level={2}>Especificação da avaliação</H>
        <P>
          Conforme a ABNT NBR 14653-2, para tratamento por fatores, o trabalho enquadra-se no <strong>Grau {r.fund.grade} de fundamentação</strong>{" "}
          ({r.fund.points} pontos: caracterização {r.fund.items[0]}, quantidade de dados {r.fund.items[1]}, identificação dos dados {r.fund.items[2]},
          intervalo do conjunto de fatores {r.fund.items[3]}) e no <strong>Grau {r.precision} de precisão</strong> (amplitude do IC 80% de{" "}
          {nf(r.ic80?.amplitude, 1)}%).
        </P>
        <H n={`${n}.3`} level={2}>Considerações que afetam a transação</H>
        <KV
          rows={[
            ["Débitos informados", opt("debitos", "Não informados")],
            ["Ocupação", opt("ocupacao")],
            ["Divergências documentais", opt("divergencias_matricula", "Não foram constatadas")],
            ["Outras considerações", opt("consideracoes_transacao")],
          ]}
        />

        {/* Quesitos */}
        {judicial && (
          <>
            <H n={sec()}>Respostas aos quesitos (art. 473, IV)</H>
            {quesitos.length ? (
              [...new Set(quesitos.map((q) => q.origem))].map((origem) => (
                <div key={origem}>
                  <p className="mt-2 text-sm font-semibold">Quesitos {origem === "Juízo" ? "do Juízo" : `do(a) ${origem}`}</p>
                  {quesitos.filter((q) => q.origem === origem).map((q, i) => (
                    <div key={i} className="my-2 text-sm">
                      <p><strong>{q.numero}.</strong> {q.pergunta}</p>
                      <p className="pl-4">Resposta: {q.resposta || <Missing name="resposta" />}</p>
                    </div>
                  ))}
                </div>
              ))
            ) : (
              <P><Missing name="quesitos" /></P>
            )}
            {d.quesitos_nao_apresentados && <P>Não apresentaram quesitos: {opt("quesitos_nao_apresentados")}.</P>}
            {assistant && d.analise_laudo_perito && (
              <>
                <H n={`${n}.1`} level={2}>Análise do laudo do perito</H>
                <P>{opt("analise_laudo_perito")}</P>
              </>
            )}
          </>
        )}

        {/* Encerramento */}
        <H n={sec()}>{judicial ? "Conclusão" : "Encerramento"}</H>
        {judicial && (
          <P>
            Em linguagem simples (art. 473, § 1º): (1) o imóvel foi vistoriado e descrito; (2) foram pesquisados {r.nTotal} imóveis
            semelhantes à venda ou vendidos na região; (3) os preços foram ajustados para as características do avaliando (desconto de
            negociação, idade e conservação e demais diferenças); (4) os dados discrepantes foram descartados; (5) a média de{" "}
            {money2(r.mean)} por m² foi multiplicada pela área de {nf(area)} m²; (6) o resultado foi arredondado para {money2(adopted)}.
          </P>
        )}
        <P>
          Com base na vistoria, na pesquisa de mercado e no tratamento técnico dos dados descritos neste {docWord}, conclui-se que o{" "}
          <strong>valor de mercado para {finalidade}</strong> do imóvel {opt("imovel_tipo", "")} situado em {subjectAddress(d)}, objeto da matrícula
          nº {v("matricula_numero")} do {v("matricula_cartorio")}, é de{" "}
          <strong>{money2(adopted)}{rent ? " mensais" : ""} ({adopted ? extensoReais(adopted) : "—"}{rent ? " por mês" : ""})</strong>, na data de referência
          de <strong>{refDate ? brDate(refDate) : <Missing name="data_referencia" />}</strong>.
        </P>
        <P>Nada mais havendo a esclarecer, encerra-se o presente {docWord}, composto por páginas numeradas e anexos.</P>
        <p className="mt-6 text-right text-sm">{opt("local_emissao", pv.default_city ?? "São José do Rio Preto/SP")}, {brDate(issued)}.</p>
        <div className="mt-14 flex items-end justify-around gap-6 break-inside-avoid text-center text-sm">
          <div>
            <p>______________________________</p>
            <p>{av("name", "avaliador_nome")}</p>
            <p>Corretor de Imóveis — CRECI {av("creci", "avaliador_creci")}</p>
            {hasCnai && <p>CNAI {pv.cnai}</p>}
            <p>CPF {av("cpf", "avaliador_cpf")}</p>
          </div>
          {hasCnai && !judicial && <div className="flex h-24 w-32 items-center justify-center border border-dashed border-slate-400 text-xs text-slate-500">Selo Certificador COFECI</div>}
        </div>
        {!judicial && (
          <P>
            {hasCnai
              ? "O Selo Certificador do COFECI é aposto ao lado da assinatura, conforme o Ato Normativo COFECI nº 001/2011."
              : "Avaliador sem inscrição no CNAI: não há Selo Certificador, e por isso o documento é denominado “Parecer de Avaliação Mercadológica”."}
          </P>
        )}

        {/* Anexos */}
        <section className="print:break-before-page">
          <H n={sec()}>Anexos</H>
          <P>Certidão atualizada da matrícula{d.matricula_data_certidao ? ` (emitida em ${brDate(String(d.matricula_data_certidao))})` : ""}, plantas e mapas, e demais documentos (IPTU, certidões) seguem anexos.</P>
          <H n={`${n}.1`} level={2}>Currículo do avaliador</H>
          <KV
            rows={[
              ["Nome", av("name", "avaliador_nome")],
              ["CRECI / CNAI", <>{av("creci", "avaliador_creci")} / {pv.cnai || "—"}</>],
              ["Contato", [pv.phone, pv.email, pv.address].filter(Boolean).join(" · ") || <Missing name="contato do avaliador" />],
              ["Formação", av("education", "avaliador_formacao")],
              ["Experiência", av("experience", "avaliador_experiencia")],
              ["Cursos e certificados", av("courses", "avaliador_cursos")],
              ["Trabalhos prestados", pv.works || "—"],
            ]}
          />
          <H n={`${n}.2`} level={2}>Tabelas de referência</H>
          <p className="mt-2 text-xs font-semibold">Vida útil (Abunahman, 1999)</p>
          <table className="w-full border-collapse text-xs">
            <tbody>
              {LIFE_TABLE.map((x) => (
                <tr key={x.label} className="border border-slate-300">
                  <td className="px-1">{x.label}</td>
                  <td className="px-1 text-right">{x.years} anos</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs font-semibold">Estados de conservação (Heidecke)</p>
          <p className="text-xs">{CONSERVATION.map((c) => `${c} ${CONSERVATION_LABELS[c]}`).join(" · ")}</p>
          <p className="mt-3 text-xs font-semibold">Ross-Heidecke: coeficiente K (%) por % de vida útil e estado</p>
          <table className="w-full border-collapse text-[10px] tabular-nums">
            <thead>
              <tr className="border border-slate-300 bg-slate-50">
                <th>% vida</th>
                {CONSERVATION.map((c) => <th key={c}>{c}</th>)}
              </tr>
            </thead>
            <tbody>
              {RH_ROWS.map((row) => (
                <tr key={row} className="border border-slate-200 text-right">
                  <td className="px-1">{row}</td>
                  {rhTable(row).map((k, i) => <td key={i} className="px-1">{nf(k)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs font-semibold">Fatores IBAPE/SP (2005)</p>
          <p className="text-xs">
            Topografia: {Object.values(TOPOGRAPHY).map((t) => `${t.label} ${nf(t.f)}`).join("; ")}. Nível:{" "}
            {Object.values(STREET_LEVEL).map((t) => `${t.label} ${nf(t.f)}`).join("; ")}. Consistência:{" "}
            {Object.values(CONSISTENCY).map((t) => `${t.label} ${nf(t.f)}`).join("; ")}.
          </p>
        </section>
      </article>
    </div>
  );
}
