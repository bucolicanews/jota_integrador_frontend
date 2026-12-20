import { api } from './api';

// Carteira de créditos do PRÓPRIO contador -- totalmente separada da carteira de cada
// empresa dele (servicos/creditos.js). Só admin ajusta (plataforma), ledger administrativo.
export const obterSaldoCreditosContador = (contadorId) => api.get(`/contadores/${contadorId}/creditos/saldo`);
export const listarMovimentosCreditosContador = (contadorId) => api.get(`/contadores/${contadorId}/creditos/movimentos`);
export const creditarContadorManualmente = (contadorId, { quantidade, motivo }) =>
  api.post(`/contadores/${contadorId}/creditos/creditar`, { quantidade, motivo });
export const debitarContadorManualmente = (contadorId, { quantidade, motivo }) =>
  api.post(`/contadores/${contadorId}/creditos/debitar`, { quantidade, motivo });
