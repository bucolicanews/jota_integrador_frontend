import { api } from './api';

export const listarLlmProprio = (empresaId) => api.get(`/empresas/${empresaId}/agentes-ia/llm-proprio`);
export const testarChaveLlmProprio = (empresaId, dados) => api.post(`/empresas/${empresaId}/agentes-ia/llm-proprio/testar-chave`, dados);
export const criarLlmProprio = (empresaId, dados) => api.post(`/empresas/${empresaId}/agentes-ia/llm-proprio`, dados);
export const atualizarLlmProprio = (empresaId, id, dados) => api.patch(`/empresas/${empresaId}/agentes-ia/llm-proprio/${id}`, dados);
export const removerLlmProprio = (empresaId, id) => api.delete(`/empresas/${empresaId}/agentes-ia/llm-proprio/${id}`);
