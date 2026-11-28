import { api } from './api';

export const consultarCnpj = (cnpj) => api.get(`/consulta-cnpj/${cnpj.replace(/\D/g, '')}`);

export const consultarCnpjCompleto = (cnpj) => api.get(`/consulta-cnpj/${cnpj.replace(/\D/g, '')}/completo`);
