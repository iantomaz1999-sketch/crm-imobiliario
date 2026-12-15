/** Campos da proposta e do contrato, por tipo de negócio. [chave, rótulo, "wide" para linha inteira] */
export const CONTRACT_FIELDS: Record<"venda" | "locacao", { title: string; fields: [string, string, string?][] }[]> = {
  venda: [
    {
      title: "Comprador",
      fields: [
        ["comprador_nome", "Nome completo"],
        ["comprador_cpf", "CPF"],
        ["comprador_estado_civil", "Estado civil"],
        ["comprador_endereco", "Endereço", "wide"],
      ],
    },
    {
      title: "Vendedor",
      fields: [
        ["vendedor_nome", "Nome completo"],
        ["vendedor_cpf", "CPF"],
      ],
    },
    {
      title: "Condições",
      fields: [
        ["valor_oferta", "Valor oferecido (R$)"],
        ["sinal", "Sinal (R$)"],
        ["forma_pagamento", "Forma de pagamento", "wide"],
        ["prazo_escritura", "Prazo para escritura"],
        ["validade", "Validade da proposta"],
      ],
    },
  ],
  locacao: [
    {
      title: "Inquilino (locatário)",
      fields: [
        ["inquilino_nome", "Nome completo"],
        ["inquilino_cpf", "CPF"],
        ["inquilino_rg", "RG"],
        ["inquilino_estado_civil", "Estado civil"],
        ["inquilino_profissao", "Profissão"],
        ["inquilino_endereco", "Endereço atual", "wide"],
      ],
    },
    {
      title: "Proprietário (locador)",
      fields: [
        ["locador_nome", "Nome completo"],
        ["locador_cpf", "CPF"],
        ["locador_endereco", "Endereço", "wide"],
      ],
    },
    {
      title: "Condições",
      fields: [
        ["inicio", "Início (dd/mm/aaaa)"],
        ["prazo_meses", "Prazo (meses)"],
        ["vencimento", "Dia do vencimento"],
        ["reajuste", "Índice de reajuste (IGP-M, IPCA)"],
        ["garantia", "Garantia (fiador, caução, seguro)"],
        ["multa_meses", "Multa rescisória (aluguéis)"],
        ["finalidade", "Uso (residencial/comercial)"],
        ["fiador", "Fiador (nome e CPF), se houver", "wide"],
        ["pagamento", "Forma de pagamento do aluguel", "wide"],
      ],
    },
  ],
};
