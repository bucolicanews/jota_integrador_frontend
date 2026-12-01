import { api } from './api';

const base = (empresaId) => `/empresas/${empresaId}/notas-fiscais`;

export const obterConfiguracaoEfdIcmsIpi = (empresaId) => api.get(`${base(empresaId)}/configuracao-efd-icms-ipi`);

export const salvarConfiguracaoEfdIcmsIpi = (empresaId, dados) => api.put(`${base(empresaId)}/configuracao-efd-icms-ipi`, dados);

export const baixarEfdIcmsIpi = (empresaId, competencia) => api.getArquivo(`${base(empresaId)}/efd-icms-ipi?competencia=${competencia}`);
