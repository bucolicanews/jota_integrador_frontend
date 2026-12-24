import { api } from './api';

const base = (empresaId) => `/empresas/${empresaId}/licencas`;

export const listarLicencas = (empresaId) => api.get(base(empresaId));
export const criarLicenca = (empresaId, dados) => api.post(base(empresaId), dados);
export const atualizarLicenca = (empresaId, id, dados) => api.patch(`${base(empresaId)}/${id}`, dados);
export const excluirLicenca = (empresaId, id) => api.delete(`${base(empresaId)}/${id}`);
export const listarGeracoesLicenca = (empresaId, id) => api.get(`${base(empresaId)}/${id}/geracoes`);
export const obterDashboardLicencas = (empresaId) => api.get(`${base(empresaId)}/dashboard`);
export const listarLicencasComStatus = (empresaId) => api.get(`${base(empresaId)}/com-status`);
