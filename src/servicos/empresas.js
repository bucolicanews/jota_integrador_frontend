import { api } from './api';

// contadorId só é necessário quando quem chama tem papel de plataforma (SUPER_ADMIN etc.)
// consultando a carteira de UM contador específico -- contador vendo a própria carteira não precisa.
export const listarEmpresas = (contadorId) =>
  api.get(contadorId ? `/empresas?contadorId=${contadorId}` : '/empresas');
export const obterEmpresa = (id) => api.get(`/empresas/${id}`);
// Workspace fixo de quem não navega por carteira (plataforma ou contador dono/operador) --
// sem parâmetros, o backend resolve pelo papel/vínculo do token.
export const obterEmpresaInterna = () => api.get('/empresas/interna');
export const criarEmpresa = (dados) => api.post('/empresas', dados);
export const atualizarEmpresa = (id, dados) => api.patch(`/empresas/${id}`, dados);
// Correção pontual de CNPJ errado -- endpoint separado de propósito (ação sensível, só
// admin/contador da carteira, sempre auditada no backend).
export const corrigirCnpjEmpresa = (id, cnpj) => api.patch(`/empresas/${id}/cnpj`, { cnpj });
// Mover empresa pra outra carteira -- só SUPER_ADMIN, sempre auditada no backend.
export const transferirCarteiraEmpresa = (id, contadorId) => api.patch(`/empresas/${id}/contador`, { contadorId });
export const atualizarModoAcessoSerpro = (id, modoAcessoSerpro) =>
  api.patch(`/empresas/${id}/modo-acesso-serpro`, { modoAcessoSerpro });
// Override aditivo sobre planos.modulos (via assinatura) -- só admin, nunca revoga o que
// o plano já concede, só soma. Mesmo padrão de atualizarModulosContador (servicos/contadores.js).
export const atualizarModulosLiberadosEmpresa = (id, modulos) => api.patch(`/empresas/${id}/modulos-liberados`, { modulos });
export const bloquearEmpresa = (id, motivo) => api.post(`/empresas/${id}/bloquear`, { motivo });
export const desbloquearEmpresa = (id) => api.post(`/empresas/${id}/desbloquear`);

// Conta PagBank PRÓPRIA da empresa (contador, empresa-cliente ou a interna_plataforma
// do admin) -- recebe a parte "seller" de um link de pagamento com split.
export const atualizarPagbankContaEmpresa = (id, dados) => api.patch(`/empresas/${id}/pagbank-conta`, dados);
export const obterStatusPagbankEmpresa = (id) => api.get(`/empresas/${id}/pagbank-conta/status`);

// Senhas de portais externos (prefeitura/SERPRO/Simples/Sisgat) -- cifradas em repouso no
// backend (CofreCriptografiaService), decifradas só nesta leitura pontual. Nunca cachear
// esse resultado fora do componente que exibe o formulário.
export const obterCredenciaisEmpresa = (id) => api.get(`/empresas/${id}/credenciais`);
export const atualizarCredenciaisEmpresa = (id, dados) => api.patch(`/empresas/${id}/credenciais`, dados);
