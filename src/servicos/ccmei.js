import { api } from './api';

/** `atualizar=true` força nova consulta ao SERPRO (gasta crédito); sem isso, serve o PDF já salvo. */
export const obterUrlCcmei = (empresaId, atualizar = false) =>
  api.get(`/empresas/${empresaId}/serpro/ccmei/url${atualizar ? '?atualizar=true' : ''}`);

// EMITIRCCMEI121 -- emissão oficial (diferente da consulta DADOSCCMEI122 acima), sempre
// chama o SERPRO de novo. Sobrescreve o mesmo PDF salvo que obterUrlCcmei serve depois.
export const emitirCcmei = (empresaId) => api.post(`/empresas/${empresaId}/serpro/ccmei/emitir`);
