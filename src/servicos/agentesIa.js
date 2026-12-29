import { api } from './api';

export const listarAgentes = () => api.get('/agentes?somenteAtivos=false');
export const listarAgentesAtivos = () => api.get('/agentes?somenteAtivos=true');
export const criarAgente = (dados) => api.post('/agentes', dados);
export const atualizarAgente = (id, dados) => api.patch(`/agentes/${id}`, dados);
