import { api } from './api';

// Procuração (Modo A)
export const obterProcuracao = (empresaId) => api.get(`/empresas/${empresaId}/procuracao`);
export const atualizarStatusProcuracao = (empresaId, dados) =>
  api.patch(`/empresas/${empresaId}/procuracao`, dados);
// Sincronização sob demanda (contador/empresário) -- chama o SERPRO de verdade pra
// atualizar o status local, sem esperar o cron diário (5h). Mesmo custo de crédito do cron.
export const sincronizarProcuracao = (empresaId) => api.post(`/empresas/${empresaId}/procuracao/sincronizar`);
// Confirmação manual (contador/empresário) -- fallback enquanto o sync automático não é
// confiável em produção. Marca ativa sem chamar o SERPRO, sem gastar crédito.
export const confirmarProcuracaoManualmente = (empresaId) => api.post(`/empresas/${empresaId}/procuracao/confirmar-manual`);

// Certificado (Modo B) -- metadados só (arquivo/senha nunca voltam da API, docs/SEGURANCA.md)
export const listarCertificados = (empresaId) => api.get(`/empresas/${empresaId}/certificado`);
export const revogarCertificado = (empresaId) => api.post(`/empresas/${empresaId}/certificado/revogar`);

/** Cadastro/rotação -- multipart (arquivo binário do certificado + campos de texto). Validade é extraída de verdade do .pfx pelo backend, não é mais enviada daqui. */
export function cadastrarOuRotacionarCertificado(empresaId, { arquivo, tipo, senha }) {
  const formData = new FormData();
  formData.append('arquivo', arquivo);
  formData.append('tipo', tipo);
  formData.append('senha', senha);
  return api.postFormData(`/empresas/${empresaId}/certificado`, formData);
}

// Testa a conexão de verdade com o SERPRO (1 chamada real, gasta crédito) -- não exige
// módulo fiscal/assinatura ativa, serve como diagnóstico de setup (procuração/certificado
// recém-cadastrado). Retorna { sucesso, motivo }.
export const testarConexaoSerpro = (empresaId) => api.post(`/empresas/${empresaId}/serpro/testar-conexao`);

/** Dry-run -- abre o .pfx com a senha informada e devolve { titular, validadeInicio, validadeFim } reais, sem cadastrar nada. */
export function testarCertificado(empresaId, { arquivo, tipo, senha }) {
  const formData = new FormData();
  formData.append('arquivo', arquivo);
  formData.append('tipo', tipo);
  formData.append('senha', senha);
  return api.postFormData(`/empresas/${empresaId}/certificado/testar`, formData);
}
