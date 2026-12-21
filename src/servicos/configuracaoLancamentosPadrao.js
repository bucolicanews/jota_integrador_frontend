import { api } from './api';

export const aplicarConfiguracaoLancamentosPadrao = (empresaId, modelo) =>
  api.post(`/empresas/${empresaId}/plano-contas/aplicar-configuracao-padrao`, { modelo });
