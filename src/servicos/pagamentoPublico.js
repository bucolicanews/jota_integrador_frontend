import { api } from './api';

// Rota PÚBLICA (/pagar/:token) -- sem login, cliente final escolhe PIX ou cartão e paga.
export const obterLinkPagamentoPublico = (token) => api.get(`/pagamento-publico/${token}`);

export const efetivarPagamentoLinkPublico = (token, dados) => api.post(`/pagamento-publico/${token}/efetivar`, dados);

export const obterChavePublicaCartaoPublico = () => api.get('/pagamento-publico/config/chave-publica-cartao');
