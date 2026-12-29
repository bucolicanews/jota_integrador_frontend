import { api } from './api';

// Config no nível da empresa -- conta caixa/banco padrão + liga/desliga geral do agente.
export const obterConfiguracaoAgenteEmpresa = (empresaId) => api.get(`/empresas/${empresaId}/agente-comprovantes/configuracao`);
export const salvarConfiguracaoAgenteEmpresa = (empresaId, dados) =>
  api.patch(`/empresas/${empresaId}/agente-comprovantes/configuracao`, dados);

// Cadeia de provedores de LLM -- vários por empresa, em ordem de fallback (mais barato/fraco
// primeiro). Chave vem decifrada do GET só pra reedição, mesmo padrão de credenciais externas.
export const listarProvedoresLlm = (empresaId) => api.get(`/empresas/${empresaId}/agente-comprovantes/provedores-llm`);
export const testarChaveProvedorLlm = (empresaId, dados) => api.post(`/empresas/${empresaId}/agente-comprovantes/provedores-llm/testar-chave`, dados);
export const criarProvedorLlm = (empresaId, dados) => api.post(`/empresas/${empresaId}/agente-comprovantes/provedores-llm`, dados);
export const atualizarProvedorLlm = (empresaId, id, dados) =>
  api.patch(`/empresas/${empresaId}/agente-comprovantes/provedores-llm/${id}`, dados);
export const removerProvedorLlm = (empresaId, id) => api.delete(`/empresas/${empresaId}/agente-comprovantes/provedores-llm/${id}`);
export const reordenarProvedoresLlm = (empresaId, itens) =>
  api.patch(`/empresas/${empresaId}/agente-comprovantes/provedores-llm/reordenar`, { itens });

// Código de uso único -- usuário manda "/vincular <CODIGO>" pro bot único da plataforma.
export const gerarCodigoVinculoTelegram = (empresaId) => api.post(`/empresas/${empresaId}/agente-comprovantes/telegram/gerar-codigo`);

export const listarMapeamentosCategoria = (empresaId) => api.get(`/empresas/${empresaId}/agente-comprovantes/mapeamentos`);
export const salvarMapeamentoCategoria = (empresaId, dados) => api.put(`/empresas/${empresaId}/agente-comprovantes/mapeamentos`, dados);
export const removerMapeamentoCategoria = (empresaId, id) => api.delete(`/empresas/${empresaId}/agente-comprovantes/mapeamentos/${id}`);

// Fila de comprovantes -- upload direto na tela OU via Telegram caem na mesma fila/pipeline.
export const listarComprovantes = (empresaId) => api.get(`/empresas/${empresaId}/agente-comprovantes/comprovantes`);
export const enviarComprovante = (empresaId, arquivo) => {
  const formData = new FormData();
  formData.append('arquivo', arquivo);
  return api.postFormData(`/empresas/${empresaId}/agente-comprovantes/comprovantes`, formData);
};
export const confirmarComprovante = (empresaId, id) => api.post(`/empresas/${empresaId}/agente-comprovantes/comprovantes/${id}/confirmar`);
export const rejeitarComprovante = (empresaId, id) => api.post(`/empresas/${empresaId}/agente-comprovantes/comprovantes/${id}/rejeitar`);
export const reclassificarComprovante = (empresaId, id, dados) =>
  api.patch(`/empresas/${empresaId}/agente-comprovantes/comprovantes/${id}/reclassificar`, dados);
