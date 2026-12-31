import { api } from './api';

const base = (empresaId, parcelaId) => `/empresas/${empresaId}/contas-a-receber/parcelas/${parcelaId}/link-pagamento`;

// Só cria o link (token público, sem método nem ordem PagBank ainda) -- cliente escolhe
// PIX ou cartão na própria página pública (/pagar/:token) ao abrir o link.
export const gerarLinkPagamento = (empresaId, parcelaId) => api.post(base(empresaId, parcelaId), {});

export const listarLinksPagamento = (empresaId, parcelaId) => api.get(base(empresaId, parcelaId));
