import { api } from './api';

const base = (empresaId) => `/empresas/${empresaId}/contas-a-receber`;

export const listarContasReceber = (empresaId, status) => api.get(`${base(empresaId)}${status ? `?status=${status}` : ''}`);

export const obterContaReceber = (empresaId, id) => api.get(`${base(empresaId)}/${id}`);

export const criarContaReceber = (empresaId, dados) => api.post(base(empresaId), dados);

export const cancelarContaReceber = (empresaId, id) => api.post(`${base(empresaId)}/${id}/cancelar`);

export const excluirContaReceber = (empresaId, id) => api.delete(`${base(empresaId)}/${id}`);

export const registrarRecebimento = (empresaId, parcelaId, dados) => api.post(`${base(empresaId)}/parcelas/${parcelaId}/recebimentos`, dados);

export const listarRecebimentosDaParcela = (empresaId, parcelaId) => api.get(`${base(empresaId)}/parcelas/${parcelaId}/recebimentos`);

export const estornarRecebimento = (empresaId, recebimentoId, motivo) => api.post(`${base(empresaId)}/recebimentos/${recebimentoId}/estornar`, { motivo });

export const relancarLancamentoContaReceber = (empresaId, id) => api.post(`${base(empresaId)}/${id}/relancar`);

export const vincularNotaFiscalEmitida = (empresaId, id, notaFiscalEmitidaId) =>
  api.post(`${base(empresaId)}/${id}/vincular-nfse`, { notaFiscalEmitidaId });

// Usado pelo relatório de impressão de NFS-e pra mostrar forma de pagamento/parcelamento vinculada.
export const buscarContaReceberPorNota = (empresaId, notaFiscalEmitidaId) =>
  api.get(`${base(empresaId)}?notaFiscalEmitidaId=${notaFiscalEmitidaId}`);
