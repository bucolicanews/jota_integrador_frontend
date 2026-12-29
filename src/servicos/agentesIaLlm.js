import { api } from './api';

export const listarLlmGlobal = () => api.get('/agentes-ia/llm-global');
export const testarChaveLlmGlobal = (dados) => api.post('/agentes-ia/llm-global/testar-chave', dados);
export const criarLlmGlobal = (dados) => api.post('/agentes-ia/llm-global', dados);
export const atualizarLlmGlobal = (id, dados) => api.patch(`/agentes-ia/llm-global/${id}`, dados);
export const removerLlmGlobal = (id) => api.delete(`/agentes-ia/llm-global/${id}`);

export const listarPrecosTokens = () => api.get('/agentes-ia/precos-tokens');
export const definirPrecoToken = (dados) => api.post('/agentes-ia/precos-tokens', dados);
export const removerPrecoToken = (id) => api.delete(`/agentes-ia/precos-tokens/${id}`);
