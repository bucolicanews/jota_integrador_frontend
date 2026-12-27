import { api } from './api';

// Provedor de LLM + chave (cifrada no backend) + conta caixa/banco padrão, por empresa.
export const obterConfiguracaoAgente = (empresaId) => api.get(`/empresas/${empresaId}/agente-comprovantes/configuracao`);
export const salvarConfiguracaoAgente = (empresaId, dados) =>
  api.patch(`/empresas/${empresaId}/agente-comprovantes/configuracao`, dados);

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
