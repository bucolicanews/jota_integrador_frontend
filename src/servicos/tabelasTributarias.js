import { api } from './api';

const base = '/configuracoes-plataforma/tabelas-tributarias';

/** Tabelas GLOBAIS (empresa_id null) -- SUPER_ADMIN/ADMIN_FINANCEIRO. Override por empresa fica em servicos/folhaPagamento.js. */
export const listarTabelasTributariasGlobais = (tipo) => api.get(`${base}${tipo ? `?tipo=${tipo}` : ''}`);

export const criarTabelaTributariaGlobal = (dados) => api.post(base, dados);

export const encerrarVigenciaTabelaTributariaGlobal = (id, vigenciaFim) => api.post(`${base}/${id}/encerrar-vigencia`, { vigenciaFim });
