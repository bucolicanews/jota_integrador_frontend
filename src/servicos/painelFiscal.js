import { api } from './api';

export const obterPainelFiscal = () => api.get('/painel-fiscal');
