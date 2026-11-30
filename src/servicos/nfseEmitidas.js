import { api } from './api';

const base = (empresaId) => `/empresas/${empresaId}/nfse-emitidas`;

export const listarNfseEmitidas = (empresaId) => api.get(base(empresaId));

export const obterNfseEmitida = (empresaId, id) => api.get(`${base(empresaId)}/${id}`);

export const criarRascunhoNfse = (empresaId, dados) => api.post(base(empresaId), dados);

export const editarRascunhoNfse = (empresaId, id, dados) => api.patch(`${base(empresaId)}/${id}`, dados);

export const transmitirNfse = (empresaId, id) => api.post(`${base(empresaId)}/${id}/transmitir`, {});

export const cancelarNfse = (empresaId, id, codigoMotivo, motivo) =>
  api.post(`${base(empresaId)}/${id}/cancelar`, { codigoMotivo, motivo });

export const substituirNfse = (empresaId, id, codigoMotivo, descricaoMotivo, dadosNovoRascunho) =>
  api.post(`${base(empresaId)}/${id}/substituir`, { codigoMotivo, descricaoMotivo, ...dadosNovoRascunho });

export const listarSeriesNfse = (empresaId) => api.get(`/empresas/${empresaId}/series-nfse`);

export const criarSerieNfse = (empresaId, serie) => api.post(`/empresas/${empresaId}/series-nfse`, { serie });

export const listarServicosFiscais = (empresaId) => api.get(`/empresas/${empresaId}/servicos-fiscais`);

export const cadastrarServicoFiscal = (empresaId, dados) => api.post(`/empresas/${empresaId}/servicos-fiscais`, dados);

export const obterConfiguracaoLancamentosNfse = (empresaId) => api.get(`${base(empresaId)}/configuracao-lancamentos`);

export const salvarConfiguracaoLancamentosNfse = (empresaId, dados) => api.put(`${base(empresaId)}/configuracao-lancamentos`, dados);

export const efetuarLancamentoNfse = (empresaId, id, modoRecebimento) => api.post(`${base(empresaId)}/${id}/efetuar-lancamento`, { modoRecebimento });

export const preVisualizarImportacaoLoteNfse = (empresaId, xmlLote) => api.post(`${base(empresaId)}/importar-lote/preview`, { xmlLote });

export const confirmarImportacaoLoteNfse = (empresaId, xmlLote, pares) => api.post(`${base(empresaId)}/importar-lote/confirmar`, { xmlLote, pares });

export const obterUrlXmlNfseEmitida = (empresaId, id) => api.get(`${base(empresaId)}/${id}/xml-url`);

export const excluirConciliacaoExternaNfse = (empresaId, id) => api.post(`${base(empresaId)}/${id}/excluir-conciliacao-externa`, {});
