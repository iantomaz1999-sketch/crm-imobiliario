/**
 * Campos da caracterização da avaliação. Os nomes seguem o dicionário do projeto de avaliação
 * (campos-ptam.md), para o CRM conversar com o formulário de vistoria e com o gerador de PTAM.
 */
import { CONSERVATION, CONSERVATION_LABELS, CONSISTENCY, STANDARDS, STANDARD_LABELS, STREET_LEVEL, TOPOGRAPHY } from "./tables";

export type FieldKind = "text" | "textarea" | "number" | "date" | "select";
export type Field = {
  key: string;
  label: string;
  kind?: FieldKind;
  options?: [string, string][];
  hint?: string;
  wide?: boolean;
};
export type FieldGroup = { id: string; title: string; ptam: string; judicial?: boolean; fields: Field[] };

const opts = (r: Record<string, { label: string }>) => Object.entries(r).map(([k, v]) => [k, v.label] as [string, string]);
const list = (...xs: string[]) => xs.map((x) => [x, x] as [string, string]);

export const OBJECTIVES = [
  "Venda / compra",
  "Partilha / divórcio",
  "Inventário",
  "Garantia / financiamento",
  "Ação judicial",
  "Dação em pagamento",
  "Atualização patrimonial",
  "Outro",
];

export const AREA_BASES: [string, string][] = [
  ["construida", "Área construída"],
  ["privativa", "Área privativa"],
  ["terreno", "Área do terreno"],
  ["total", "Área total"],
];

export const FIELD_GROUPS: FieldGroup[] = [
  {
    id: "solicitante",
    title: "Solicitante e contratação",
    ptam: "Itens 1 e 2",
    fields: [
      { key: "solicitante_nome", label: "Solicitante (nome, razão social ou vara)" },
      { key: "solicitante_cpf_cnpj", label: "CPF/CNPJ do solicitante (ou nº do processo)" },
      { key: "solicitante_endereco", label: "Endereço do solicitante (opcional)", wide: true },
      { key: "proprietario_nome", label: "Proprietário conforme matrícula" },
      { key: "objetivo", label: "Objetivo (uso do laudo)", kind: "select", options: list(...OBJECTIVES) },
      { key: "local_emissao", label: "Local da emissão" },
    ],
  },
  {
    id: "localizacao",
    title: "Localização e tipo",
    ptam: "Item 3.1",
    fields: [
      { key: "imovel_tipo", label: "Tipo do imóvel (como vai no laudo)" },
      { key: "imovel_uso", label: "Uso", kind: "select", options: list("residencial", "comercial", "misto", "industrial", "rural") },
      { key: "end_logradouro", label: "Logradouro", wide: true },
      { key: "end_numero", label: "Número" },
      { key: "end_complemento", label: "Complemento (apto, bloco, lote, quadra)" },
      { key: "end_bairro", label: "Bairro / loteamento" },
      { key: "condominio_nome", label: "Condomínio ou edifício" },
      { key: "end_municipio", label: "Município" },
      { key: "end_uf", label: "UF" },
      { key: "end_cep", label: "CEP" },
      { key: "coordenadas", label: "Coordenadas (lat, long; obrigatório no rural)" },
    ],
  },
  {
    id: "documentos",
    title: "Matrícula e documentos",
    ptam: "Item 3.2",
    fields: [
      { key: "matricula_numero", label: "Nº da matrícula" },
      { key: "matricula_cartorio", label: "Cartório de Registro de Imóveis", wide: true },
      { key: "matricula_data_certidao", label: "Data da certidão (até 30 dias)", kind: "date" },
      { key: "inscricao_iptu", label: "Inscrição do IPTU" },
    ],
  },
  {
    id: "areas",
    title: "Áreas, dimensões e confrontações",
    ptam: "Item 3.3",
    fields: [
      { key: "area_terreno", label: "Área do terreno (m²)", kind: "number" },
      { key: "area_construida", label: "Área construída (m²)", kind: "number" },
      { key: "area_privativa", label: "Área privativa (m²)", kind: "number" },
      { key: "area_comum", label: "Área de uso comum (m²)", kind: "number" },
      { key: "area_total", label: "Área real total (m²)", kind: "number" },
      { key: "fracao_ideal", label: "Fração ideal" },
      { key: "testada", label: "Testada (m)", kind: "number" },
      { key: "profundidade", label: "Profundidade (m)", kind: "number" },
      { key: "area_base", label: "Área usada no cálculo", kind: "select", options: AREA_BASES },
      { key: "confrontacoes", label: "Medidas perimétricas e confrontações", kind: "textarea", wide: true },
    ],
  },
  {
    id: "terreno",
    title: "Terreno",
    ptam: "Item 3.5",
    fields: [
      { key: "posicao_terreno", label: "Posição", kind: "select", options: list("meio de quadra", "esquina", "frentes múltiplas") },
      { key: "topografia", label: "Topografia (IBAPE/SP)", kind: "select", options: opts(TOPOGRAPHY) },
      { key: "nivel_rua", label: "Nível em relação à rua", kind: "select", options: opts(STREET_LEVEL) },
      { key: "consistencia", label: "Consistência (IBAPE/SP)", kind: "select", options: opts(CONSISTENCY) },
      { key: "ocupacao", label: "Ocupação", kind: "select", options: list("desocupado", "ocupado pelo proprietário", "locado", "invadido") },
    ],
  },
  {
    id: "edificacao",
    title: "Edificação",
    ptam: "Item 3.5",
    fields: [
      { key: "padrao_construtivo", label: "Padrão construtivo", kind: "select", options: STANDARDS.map((s) => [s, STANDARD_LABELS[s]]) },
      {
        key: "conservacao_heidecke",
        label: "Estado de conservação (Heidecke)",
        kind: "select",
        options: CONSERVATION.map((c) => [c, `${c} — ${CONSERVATION_LABELS[c]}`]),
      },
      { key: "idade_real", label: "Idade real (anos)", kind: "number" },
      { key: "idade_aparente", label: "Idade aparente (anos)", kind: "number", hint: "usada quando a real é desconhecida" },
      { key: "vida_util", label: "Vida útil (anos)", kind: "number", hint: "vazio = tabela de Abunahman pelo tipo e padrão" },
      { key: "pavimentos", label: "Pavimentos", kind: "number" },
      { key: "dormitorios", label: "Dormitórios", kind: "number" },
      { key: "suites", label: "Suítes", kind: "number" },
      { key: "banheiros", label: "Banheiros", kind: "number" },
      { key: "lavabos", label: "Lavabos", kind: "number" },
      { key: "vagas", label: "Vagas", kind: "number" },
    ],
  },
  {
    id: "regiao",
    title: "Região e infraestrutura",
    ptam: "Item 3.4",
    fields: [
      { key: "infraestrutura", label: "Infraestrutura (água, esgoto, energia, pavimentação...)", wide: true },
      { key: "regiao_descricao", label: "Região: uso predominante, comércio e serviços próximos", kind: "textarea", wide: true },
      { key: "valorizantes", label: "Elementos valorizantes", kind: "textarea" },
      { key: "desvalorizantes", label: "Elementos desvalorizantes", kind: "textarea" },
      { key: "aproveitamento_economico", label: "Aproveitamento econômico (uso atual / vocação)" },
      { key: "divergencias_matricula", label: "Divergências com a matrícula", hint: "ou “Não foram constatadas”" },
    ],
  },
  {
    id: "vistoria",
    title: "Vistoria",
    ptam: "Itens 3.5 e 3.6",
    fields: [
      { key: "vistoria_data", label: "Data da vistoria", kind: "date" },
      { key: "vistoria_tipo", label: "Tipo de vistoria", kind: "select", options: list("Interna e externa", "Somente externa") },
      { key: "vistoria_acompanhante", label: "Quem acompanhou" },
      { key: "vistoria_justificativa", label: "Justificativa (se só externa)" },
      { key: "descricao_ambientes", label: "Descrição dos ambientes (cômodo a cômodo)", kind: "textarea", wide: true },
      { key: "acabamentos", label: "Acabamentos (pisos, paredes, forro, esquadrias, cobertura)", kind: "textarea", wide: true },
      { key: "instalacoes", label: "Instalações (elétrica, hidráulica, aquecimento, ar...)", kind: "textarea" },
      { key: "lazer_equipamentos", label: "Lazer e equipamentos", kind: "textarea" },
      { key: "patologias", label: "Patologias aparentes", kind: "textarea", hint: "ou “Não foram constatadas”" },
      { key: "fotos_link", label: "Link da pasta de fotos da vistoria" },
    ],
  },
  {
    id: "mercado",
    title: "Diagnóstico do mercado",
    ptam: "Item 3.7",
    fields: [
      { key: "mercado_liquidez", label: "Liquidez", kind: "select", options: list("alta", "média", "baixa") },
      { key: "mercado_tempo_venda", label: "Tempo de venda", hint: "ex.: 3 a 6 meses" },
      { key: "mercado_oferta", label: "Oferta de imóveis semelhantes", kind: "textarea" },
      { key: "mercado_demanda", label: "Demanda", kind: "textarea" },
      { key: "justificativa_oferta", label: "Justificativa do desconto de oferta", kind: "textarea", wide: true },
      { key: "mercado_fonte", label: "Fontes consultadas", wide: true },
    ],
  },
  {
    id: "consideracoes",
    title: "Considerações e ressalvas",
    ptam: "Itens 2.4 e 5.3",
    fields: [
      { key: "debitos", label: "Débitos informados (IPTU, condomínio)", hint: "ou “Não informados”" },
      { key: "consideracoes_transacao", label: "Outras considerações da transação", kind: "textarea" },
      { key: "ressalvas_especificas", label: "Ressalvas específicas deste laudo", kind: "textarea", wide: true },
      { key: "justificativa_valor", label: "Justificativa do valor adotado (se fora do arredondamento)", kind: "textarea", wide: true },
    ],
  },
  {
    id: "judicial",
    title: "Processo judicial (CPC, art. 473)",
    ptam: "Laudo e parecer",
    judicial: true,
    fields: [
      { key: "processo_numero", label: "Nº do processo (CNJ)" },
      { key: "processo_vara", label: "Vara" },
      { key: "processo_comarca", label: "Comarca" },
      { key: "processo_acao", label: "Natureza da ação" },
      { key: "autor_nome", label: "Autor(es)" },
      { key: "reu_nome", label: "Réu(s)" },
      { key: "outras_partes", label: "Outras partes / Ministério Público" },
      { key: "decisao_nomeacao", label: "Decisão de nomeação (data e fls.)" },
      { key: "parte_representada", label: "Parte representada (só parecer de assistente)" },
      { key: "perito_nome", label: "Perito do juízo (só parecer de assistente)" },
      { key: "objeto_pericia", label: "Objeto da perícia (art. 473, I)", kind: "textarea", wide: true },
      { key: "assistentes_tecnicos", label: "Assistentes técnicos indicados" },
      { key: "comunicacao_partes", label: "Comunicação da vistoria às partes (arts. 466 e 474)" },
      { key: "limites_especificos", label: "Limites do encargo (art. 473, § 2º)", kind: "textarea" },
      { key: "diligencias", label: "Diligências realizadas (art. 473, § 3º)", kind: "textarea" },
      { key: "documentos_consultados", label: "Documentos consultados (com fls.)", kind: "textarea", wide: true },
      { key: "quesitos_nao_apresentados", label: "Quem não apresentou quesitos" },
      { key: "analise_laudo_perito", label: "Análise do laudo do perito (só parecer de assistente)", kind: "textarea", wide: true },
    ],
  },
];

export const ALL_FIELDS = FIELD_GROUPS.flatMap((g) => g.fields);
export const NUMBER_FIELDS = new Set(ALL_FIELDS.filter((f) => f.kind === "number").map((f) => f.key));

export type Quesito = { origem: string; numero: string; pergunta: string; resposta: string };
export type AppraisalData = Record<string, string | number | null | Quesito[] | undefined> & { quesitos?: Quesito[] };

export const QUESITO_ORIGINS = ["Juízo", "Autor", "Réu", "Ministério Público"];

/** Texto de exibição de um campo com opções (ex.: topografia "caido_5" → "Caído para os fundos até 5%"). */
export function fieldText(key: string, value: unknown) {
  if (value == null || value === "") return "";
  const f = ALL_FIELDS.find((x) => x.key === key);
  const opt = f?.options?.find(([k]) => k === String(value));
  return opt ? opt[1] : String(value);
}
