import { api } from './api';

export const obterPainelLicencas = (empresaId) => api.get(`/empresas/${empresaId}/painel-licencas`);
