import { api } from './api';

const base = (empresaId) => `/empresas/${empresaId}/esocial`;

export const obterConfiguracaoLancamentosEsocial = (empresaId) => api.get(`${base(empresaId)}/configuracao-lancamentos`);

export const salvarConfiguracaoLancamentosEsocial = (empresaId, dados) => api.put(`${base(empresaId)}/configuracao-lancamentos`, dados);

export const importarRemuneracaoEsocial = (empresaId, { arquivos, confirmar }) =>
  api.post(`${base(empresaId)}/importar-remuneracao`, { arquivos, confirmar });

export const listarImportacoesEsocial = (empresaId, { ano, mes } = {}) => {
  const query = new URLSearchParams();
  if (ano) query.set('ano', ano);
  if (mes) query.set('mes', mes);
  const texto = query.toString();
  return api.get(`${base(empresaId)}/importacoes${texto ? `?${texto}` : ''}`);
};

export const efetuarLancamentoImportacaoEsocial = (empresaId, importacaoId) =>
  api.post(`${base(empresaId)}/importacoes/${importacaoId}/efetuar-lancamento`, {});

export const excluirImportacaoEsocial = (empresaId, importacaoId) => api.delete(`${base(empresaId)}/importacoes/${importacaoId}`);
