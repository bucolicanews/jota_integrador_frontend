import { api } from './api';

const base = (empresaId) => `/empresas/${empresaId}/folha-pagamento`;

// Funcionários
export const listarFuncionarios = (empresaId, somenteAtivos) =>
  api.get(`${base(empresaId)}/funcionarios${somenteAtivos === undefined ? '' : `?somenteAtivos=${somenteAtivos}`}`);

export const criarFuncionario = (empresaId, dados) => api.post(`${base(empresaId)}/funcionarios`, dados);

export const atualizarFuncionario = (empresaId, funcionarioId, dados) => api.put(`${base(empresaId)}/funcionarios/${funcionarioId}`, dados);

export const desativarFuncionario = (empresaId, funcionarioId) => api.post(`${base(empresaId)}/funcionarios/${funcionarioId}/desativar`, {});

export const reativarFuncionario = (empresaId, funcionarioId) => api.post(`${base(empresaId)}/funcionarios/${funcionarioId}/reativar`, {});

// Rubricas fixas do funcionário (comissão %/gratificação recorrente)
export const listarRubricasFixasFuncionario = (empresaId, funcionarioId, somenteAtivas) =>
  api.get(`${base(empresaId)}/funcionarios/${funcionarioId}/rubricas-fixas${somenteAtivas === undefined ? '' : `?somenteAtivas=${somenteAtivas}`}`);

export const criarRubricaFixaFuncionario = (empresaId, funcionarioId, dados) =>
  api.post(`${base(empresaId)}/funcionarios/${funcionarioId}/rubricas-fixas`, dados);

export const desativarRubricaFixaFuncionario = (empresaId, funcionarioId, rubricaFixaId) =>
  api.post(`${base(empresaId)}/funcionarios/${funcionarioId}/rubricas-fixas/${rubricaFixaId}/desativar`, {});

// Documentos anexos do funcionário (CTPS/RG/comprovantes -- cifrados no backend antes do R2)
export const listarDocumentosFuncionario = (empresaId, funcionarioId) => api.get(`${base(empresaId)}/funcionarios/${funcionarioId}/documentos`);

export const anexarDocumentoFuncionario = (empresaId, funcionarioId, { arquivo, tipo }) => {
  const formData = new FormData();
  formData.append('arquivo', arquivo);
  formData.append('tipo', tipo);
  return api.postFormData(`${base(empresaId)}/funcionarios/${funcionarioId}/documentos`, formData);
};

export const baixarDocumentoFuncionario = (empresaId, funcionarioId, documentoId) =>
  api.getArquivo(`${base(empresaId)}/funcionarios/${funcionarioId}/documentos/${documentoId}`);

export const removerDocumentoFuncionario = (empresaId, funcionarioId, documentoId) =>
  api.delete(`${base(empresaId)}/funcionarios/${funcionarioId}/documentos/${documentoId}`);

// Configuração (RAT/FAP/terceiros/anexo/% hora extra)
export const obterConfiguracaoFolha = (empresaId) => api.get(`${base(empresaId)}/configuracao`);

export const salvarConfiguracaoFolha = (empresaId, dados) => api.put(`${base(empresaId)}/configuracao`, dados);

// Configuração de lançamentos (contas despesa/passivo)
export const obterConfiguracaoLancamentosFolha = (empresaId) => api.get(`${base(empresaId)}/configuracao-lancamentos`);

export const salvarConfiguracaoLancamentosFolha = (empresaId, dados) => api.put(`${base(empresaId)}/configuracao-lancamentos`, dados);

// Rubricas
export const listarRubricas = (empresaId, somenteAtivas) =>
  api.get(`${base(empresaId)}/rubricas${somenteAtivas === undefined ? '' : `?somenteAtivas=${somenteAtivas}`}`);

export const criarRubrica = (empresaId, dados) => api.post(`${base(empresaId)}/rubricas`, dados);

export const atualizarRubrica = (empresaId, rubricaId, dados) => api.put(`${base(empresaId)}/rubricas/${rubricaId}`, dados);

export const desativarRubrica = (empresaId, rubricaId) => api.post(`${base(empresaId)}/rubricas/${rubricaId}/desativar`, {});

// Tabelas tributárias -- override por empresa (vazio = usa a global, ver servicos/tabelasTributarias.js)
export const listarTabelasTributariasEmpresa = (empresaId, tipo) => api.get(`${base(empresaId)}/tabelas-tributarias${tipo ? `?tipo=${tipo}` : ''}`);

export const criarTabelaTributariaEmpresa = (empresaId, dados) => api.post(`${base(empresaId)}/tabelas-tributarias`, dados);

export const encerrarVigenciaTabelaTributariaEmpresa = (empresaId, id, vigenciaFim) =>
  api.post(`${base(empresaId)}/tabelas-tributarias/${id}/encerrar-vigencia`, { vigenciaFim });

// Calcular / fechar / listar folhas
export const calcularFolha = (empresaId, funcionarioId, { competencia, itens }) =>
  api.post(`${base(empresaId)}/funcionarios/${funcionarioId}/calcular`, { competencia, itens });

export const listarFolhas = (empresaId, competencia) => api.get(`${base(empresaId)}?competencia=${competencia}`);

export const fecharFolha = (empresaId, folhaId) => api.post(`${base(empresaId)}/${folhaId}/fechar`, {});
