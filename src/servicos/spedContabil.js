import { api } from './api';

const base = (empresaId) => `/empresas/${empresaId}/sped-contabil`;

export const obterConfiguracaoEcd = (empresaId) => api.get(`${base(empresaId)}/configuracao-ecd`);

export const salvarConfiguracaoEcd = (empresaId, dados) => api.put(`${base(empresaId)}/configuracao-ecd`, dados);

export const baixarEcd = (empresaId, ano) => api.getArquivo(`${base(empresaId)}/ecd?ano=${ano}`);
