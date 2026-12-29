import { api } from './api';

export const listarExecucoes = (empresaId, agenteId) => api.get(`/empresas/${empresaId}/agentes/${agenteId}/execucoes`);
export const executarAgente = (empresaId, agenteId, dados) => api.post(`/empresas/${empresaId}/agentes/${agenteId}/execucoes`, dados);
