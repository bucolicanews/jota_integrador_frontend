import { api } from './api';

const base = (empresaId) => `/empresas/${empresaId}/notas-fiscais`;

export const obterConfiguracaoEfdContribuicoes = (empresaId) => api.get(`${base(empresaId)}/configuracao-efd-contribuicoes`);

export const salvarConfiguracaoEfdContribuicoes = (empresaId, dados) => api.put(`${base(empresaId)}/configuracao-efd-contribuicoes`, dados);

export const baixarEfdContribuicoes = (empresaId, competencia) => api.getArquivo(`${base(empresaId)}/efd-contribuicoes?competencia=${competencia}`);
