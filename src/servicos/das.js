import { api } from './api';

const base = (empresaId) => `/empresas/${empresaId}/das`;

export const listarDas = (empresaId) => api.get(base(empresaId));

export const obterUrlPdfDas = (empresaId, dasId) => api.get(`${base(empresaId)}/${dasId}/url`);

// Recibo de entrega da declaração, só Simples Nacional -- cacheado no sync (nunca
// gasta crédito ao clicar, igual obterUrlPdfDas). 404 se o sync ainda não trouxe o
// recibo dessa competência (ver docs do backend: shape de CONSDECREC15 não confirmado).
export const obterUrlReciboDas = (empresaId, dasId) => api.get(`${base(empresaId)}/${dasId}/recibo-url`);

// Declaração (Programa Gerador do DAS -- Declaratório), mesma chamada CONSDECREC15
// do recibo -- mesmo padrão de cache/404 de obterUrlReciboDas.
export const obterUrlDeclaracaoDas = (empresaId, dasId) => api.get(`${base(empresaId)}/${dasId}/declaracao-url`);

// filtro = { competenciaInicio, competenciaFim } (AAAA-MM-DD, opcional) -- sem os dois, backend usa a janela padrão de 3 meses.
export const sincronizarDas = (empresaId, filtro = {}) => api.post(`${base(empresaId)}/sincronizar`, filtro);

export const estimarSincronizacaoDas = (empresaId, filtro = {}) => {
  const query = new URLSearchParams();
  if (filtro.competenciaInicio) query.set('competenciaInicio', filtro.competenciaInicio);
  if (filtro.competenciaFim) query.set('competenciaFim', filtro.competenciaFim);
  const qs = query.toString();
  return api.get(`${base(empresaId)}/sincronizar/estimativa${qs ? `?${qs}` : ''}`);
};

// Boleto real (código de barras), só Simples Nacional -- sempre gera de novo no SERPRO
// (valor muda com juros/multa se vencido), diferente de obterUrlPdfDas (o Extrato, cacheado).
// dataConsolidacao (AAAA-MM-DD, opcional) é até quando o boleto fica válido pra pagar --
// SERPRO exige estritamente futura.
export const gerarSegundaViaDas = (empresaId, dasId, dataConsolidacao) =>
  api.post(`${base(empresaId)}/${dasId}/segunda-via`, dataConsolidacao ? { dataConsolidacao } : {});

export const obterConfiguracaoLancamentosDas = (empresaId) => api.get(`${base(empresaId)}/configuracao-lancamentos`);

export const salvarConfiguracaoLancamentosDas = (empresaId, dados) => api.put(`${base(empresaId)}/configuracao-lancamentos`, dados);

export const listarPendenciasBaixaDas = (empresaId) => api.get(`${base(empresaId)}/pendencias-baixa`);

export const baixarDas = (empresaId, dasId, dados) => api.post(`${base(empresaId)}/${dasId}/baixa`, dados);

// Gatilho manual pra gerar a provisão de um DAS que ficou sem lançamento (geralmente porque a config não existia na hora do sync) -- nunca chama SERPRO, zero crédito.
export const gerarProvisaoDas = (empresaId, dasId) => api.post(`${base(empresaId)}/${dasId}/provisao`);

// Transmite a declaração PGDAS-D real pro SERPRO (TRANSDECLARACAO11) e encadeia a
// geração do DAS -- AÇÃO IRREVERSÍVEL (declaração fiscal real, só desfaz com
// retificação formal). competencia no formato AAAA-MM-01.
export const transmitirDeclaracaoPgdasd = (empresaId, competencia, dados = {}) =>
  api.post(`${base(empresaId)}/${competencia}/transmitir-declaracao`, dados);

// CONSULTIMADECREC14 -- última declaração/recibo do PGDASD, sem precisar saber o período de antemão.
export const consultarUltimaDeclaracaoPgdasd = (empresaId, periodoApuracao) =>
  api.get(`${base(empresaId)}/pgdasd/ultima-declaracao?periodoApuracao=${periodoApuracao}`);

// GERARDASCODBARRA22 -- DAS do MEI só com código de barras, sem PDF. Sempre gasta crédito (nunca cacheado).
export const gerarDasCodigoBarrasMei = (empresaId, periodoApuracao, dataConsolidacao) =>
  api.post(`${base(empresaId)}/mei/codigo-barras`, { periodoApuracao, ...(dataConsolidacao ? { dataConsolidacao } : {}) });

// ATUBENEFICIO23 -- atualiza indicador de benefício do MEI por período (array de {periodoApuracao, indicadorBeneficio}).
export const atualizarBeneficioMei = (empresaId, anoCalendario, infoBeneficio) =>
  api.post(`${base(empresaId)}/mei/beneficio`, { anoCalendario, infoBeneficio });

// DIVIDAATIVA24 -- dívida ativa do MEI por ano-calendário.
export const consultarDividaAtivaMei = (empresaId, anoCalendario) =>
  api.get(`${base(empresaId)}/mei/divida-ativa?anoCalendario=${anoCalendario}`);

// COMPARRECADACAO72 -- comprovante de arrecadação em PDF, servido via signed URL (resultado.comprovanteUrl), nunca base64/blob direto.
export const emitirComprovanteArrecadacao = (empresaId, numeroDocumento) =>
  api.get(`${base(empresaId)}/pagtoweb/comprovante?numeroDocumento=${numeroDocumento}`);

// CONTACONSDOCARRPG73 -- contagem de documentos de arrecadação pagos, com filtro opcional de período.
export const contarDocumentosArrecadacao = (empresaId, filtro = {}) => {
  const query = new URLSearchParams();
  if (filtro.dataInicio) query.set('dataInicio', filtro.dataInicio);
  if (filtro.dataFim) query.set('dataFim', filtro.dataFim);
  const qs = query.toString();
  return api.get(`${base(empresaId)}/pagtoweb/contar-documentos${qs ? `?${qs}` : ''}`);
};

// Histórico já salvo de qualquer um dos serviços acima -- nunca chama o SERPRO, zero crédito.
export const listarHistoricoConsultaDas = (empresaId, idServico) => api.get(`${base(empresaId)}/historico/${idServico}`);

// TRANSDECLARACAO151 -- declaração anual do MEI (DASN-SIMEI). AÇÃO IRREVERSÍVEL, declaração fiscal real.
export const transmitirDeclaracaoDasnSimei = (empresaId, dados) => api.post(`${base(empresaId)}/dasnsimei/transmitir-declaracao`, dados);

// CONSULTIMADECREC152 -- declaração(ões) anual(is) do MEI já transmitida(s) num ano-calendário.
export const consultarUltimaDeclaracaoDasnSimei = (empresaId, anoCalendario) =>
  api.get(`${base(empresaId)}/dasnsimei/ultima-declaracao?anoCalendario=${anoCalendario}`);

// GERARDASEXCESSO153 -- DAS de excesso de receita bruta do MEI.
export const emitirDasExcessoDasnSimei = (empresaId, anoCalendario) => api.post(`${base(empresaId)}/dasnsimei/das-excesso`, { anoCalendario });

// TRANSDECLARACAO141 -- declaração anual Simples Nacional (ME/EPP). AÇÃO IRREVERSÍVEL, declaração fiscal real.
export const transmitirDeclaracaoDefis = (empresaId, dados) => api.post(`${base(empresaId)}/defis/transmitir-declaracao`, dados);

// CONSDECLARACAO142 -- lista todas as declarações DEFIS já transmitidas pela empresa.
export const consultarDeclaracoesDefis = (empresaId) => api.get(`${base(empresaId)}/defis/declaracoes`);

// CONSULTIMADECREC143 -- última declaração DEFIS transmitida num ano-calendário, com recibo+PDF.
export const consultarUltimaDeclaracaoReciboDefis = (empresaId, anoCalendario) =>
  api.get(`${base(empresaId)}/defis/ultima-declaracao?anoCalendario=${anoCalendario}`);

// CONSDECREC144 -- declaração DEFIS específica por idDefis, com recibo+PDF.
export const consultarDeclaracaoReciboDefis = (empresaId, idDefis) => api.get(`${base(empresaId)}/defis/declaracao?idDefis=${idDefis}`);

// Parcelamento MEI (PARCMEI/PARCMEI-ESP/PERTMEI/RELPMEI) -- mesmos 5 serviços em cada programa.
export const listarPedidosParcelamentoMei = (empresaId, programa) => api.get(`${base(empresaId)}/parcelamento-mei/pedidos?programa=${programa}`);
export const listarParcelasParaGerarMei = (empresaId, programa) => api.get(`${base(empresaId)}/parcelamento-mei/parcelas-para-gerar?programa=${programa}`);
export const consultarParcelamentoMei = (empresaId, programa, numeroParcelamento) =>
  api.get(`${base(empresaId)}/parcelamento-mei/consultar?programa=${programa}&numeroParcelamento=${numeroParcelamento}`);
export const consultarDetalhePagamentoParcelaMei = (empresaId, programa, numeroParcelamento, anoMesParcela) =>
  api.get(`${base(empresaId)}/parcelamento-mei/detalhe-pagamento?programa=${programa}&numeroParcelamento=${numeroParcelamento}&anoMesParcela=${anoMesParcela}`);
export const gerarDasParcelamentoMei = (empresaId, programa, parcelaParaEmitir) =>
  api.post(`${base(empresaId)}/parcelamento-mei/gerar-das`, { programa, parcelaParaEmitir });

// Mesmo catálogo idSistema/idServico de src/das/dominio/parcelamento-mei.ts (backend) --
// só pra saber qual idServico usar na lista de histórico por programa.
export const IDS_SERVICO_PARCELAMENTO_MEI = {
  PARCMEI: { gerarDas: 'GERARDAS201', parcelasParaGerar: 'PARCELASPARAGERAR202', pedidosParc: 'PEDIDOSPARC203', obterParc: 'OBTERPARC204', detPagtoParc: 'DETPAGTOPARC205' },
  'PARCMEI-ESP': { gerarDas: 'GERARDAS211', parcelasParaGerar: 'PARCELASPARAGERAR212', pedidosParc: 'PEDIDOSPARC213', obterParc: 'OBTERPARC214', detPagtoParc: 'DETPAGTOPARC215' },
  PERTMEI: { gerarDas: 'GERARDAS221', parcelasParaGerar: 'PARCELASPARAGERAR222', pedidosParc: 'PEDIDOSPARC223', obterParc: 'OBTERPARC224', detPagtoParc: 'DETPAGTOPARC225' },
  RELPMEI: { gerarDas: 'GERARDAS231', parcelasParaGerar: 'PARCELASPARAGERAR232', pedidosParc: 'PEDIDOSPARC233', obterParc: 'OBTERPARC234', detPagtoParc: 'DETPAGTOPARC235' },
};
export const PROGRAMAS_PARCELAMENTO_MEI = ['PARCMEI', 'PARCMEI-ESP', 'PERTMEI', 'RELPMEI'];
