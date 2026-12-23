import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAutenticacao } from './useAutenticacao';
import { listarEmpresas, obterEmpresaInterna } from '../servicos/empresas';
import { listarPermissoesUsuario } from '../servicos/usuarios';
import { definirEmpresaAtiva, limparEmpresaAtiva } from '../store/empresaAtivaSlice';

// Cada chamada de useEmpresaAtiva() tem seu próprio estado de carteira (useState local,
// sem store compartilhada) -- quando uma empresa nova é criada numa tela (ex: ContabilEmpresas),
// a instância do hook rodando no Header nunca sabe disso e continua com a lista velha até um
// reload inteiro da página. Esse evento global avisa todas as instâncias pra recarregar.
export const EVENTO_CARTEIRA_ATUALIZADA = 'jota:carteira-atualizada';
export const avisarCarteiraAtualizada = () => window.dispatchEvent(new Event(EVENTO_CARTEIRA_ATUALIZADA));

/**
 * Resolve "de qual empresa são os dados" nas telas contábeis portadas do jotaCaixa
 * (rotas globais tipo /lancamentos, sem :empresaId na URL).
 *
 * Papéis de empresa (EMPRESARIO_DONO/OPERADOR_EMPRESA) já têm exatamente 1 empresa fixa
 * (usuario.empresaId, vem do JWT) -- não precisam escolher nada, igual o Cliente do
 * jotaCaixa. Papéis de contador têm N empresas na carteira -- precisam de um seletor
 * persistente (Header), guardado em `empresaAtivaSlice`/localStorage. Papéis de plataforma
 * (2026-12-21) ganharam o mesmo seletor, só que com TODAS as empresas do sistema como
 * "carteira" (qualquer contador, inclusive a própria interna_plataforma) -- sem seleção
 * ainda, cai no workspace fixo da própria Jota por default (GET /empresas/interna), mas
 * depois disso pode trocar livremente igual ao contador.
 */
export function useEmpresaAtiva() {
  const { usuario } = useAutenticacao();
  const dispatch = useDispatch();
  const persistido = useSelector((state) => state.empresaAtiva);
  const [carteira, setCarteira] = useState(null);
  const [carregandoCarteira, setCarregandoCarteira] = useState(false);

  // O valor persistido só é válido se pertence ao usuário ATUALMENTE logado -- sem isso,
  // um segundo usuário no mesmo navegador (outro contador, ou o admin) herdava a empresa
  // selecionada pelo anterior (bug real: admin aparecia com saldo de crédito de uma
  // empresa de cliente). `usuario` pode ainda não ter carregado (null) -- nesse caso
  // trata como inválido também, nunca mostra um valor "talvez" certo.
  const empresaAtivaPersistida = usuario && persistido.usuarioId === usuario.id ? persistido.empresa : null;

  // Por `escopo` (claim real, vem do backend), nunca mais lista fixa de nome de papel --
  // papel customizado (criado em /admin/papeis) tem nome livre, nunca bate numa lista de
  // literais, e ficava sem seletor de carteira/empresa nenhum (empresaId nunca resolvia).
  const ehContador = Boolean(usuario && usuario.escopo === 'contador');
  const ehPlataforma = Boolean(usuario && usuario.escopo === 'plataforma');
  const empresaFixaDeUsuarioEmpresa = !ehContador && !ehPlataforma ? usuario?.empresaId ?? null : null;

  // Dono do escopo (CONTADOR_DONO/SUPER_ADMIN, nuncaRestringe=true) sempre navega a
  // própria carteira -- não se autolimita. Operador (nuncaRestringe=false, papel de
  // sistema OU customizado) só se a permissão carteira_empresas:visualizar foi
  // deliberadamente concedida -- opt-in, nem todo operador deveria dar assessoria a
  // outra empresa/contador, a maioria fica restrita à própria empresa (pedido do
  // usuário 2026-12-23).
  const ehDonoDoEscopo = Boolean(usuario?.nuncaRestringe) && (ehContador || ehPlataforma);
  const restrito = Boolean(usuario && !usuario.nuncaRestringe);
  const [temPermissaoCarteira, setTemPermissaoCarteira] = useState(null);

  useEffect(() => {
    if (!restrito || !usuario?.id || (!ehContador && !ehPlataforma)) {
      setTemPermissaoCarteira(null);
      return;
    }
    listarPermissoesUsuario(usuario.id)
      .then((dados) => setTemPermissaoCarteira(dados.concedidas.some((p) => p.chave === 'carteira_empresas:visualizar')))
      .catch(() => setTemPermissaoCarteira(false));
  }, [restrito, usuario?.id, ehContador, ehPlataforma]);

  const podeNavegarCarteira = ehDonoDoEscopo || temPermissaoCarteira === true;

  // Dono trocou (outro usuário logado nesse navegador, ou nenhum usuário ainda) --
  // descarta o resíduo do usuário anterior em vez de deixar reaproveitável por engano.
  useEffect(() => {
    if (!usuario) return;
    if (persistido.usuarioId && persistido.usuarioId !== usuario.id) {
      dispatch(limparEmpresaAtiva());
    }
  }, [usuario, persistido.usuarioId, dispatch]);

  // Contador: carteira de clientes + a própria empresa (tipo='interna_contador', nunca
  // vem em listarEmpresas() -- é a contabilidade do próprio escritório, não um cliente)
  // na mesma lista, pra ele poder selecionar "a si mesmo" no mesmo seletor do Header.
  // Plataforma: listarEmpresas() sem contadorId agora devolve TODAS as empresas do sistema
  // (qualquer contador, incluindo interna_plataforma) -- mesmo seletor do contador, carteira
  // é o sistema inteiro em vez de uma carteira só (2026-12-21).
  useEffect(() => {
    if (!podeNavegarCarteira) return;

    function carregarCarteira() {
      setCarregandoCarteira(true);
      if (ehContador) {
        Promise.all([listarEmpresas().catch(() => []), obterEmpresaInterna().catch(() => null)])
          .then(([lista, propria]) => setCarteira(propria ? [{ ...propria, ehPropria: true }, ...lista] : lista))
          .finally(() => setCarregandoCarteira(false));
      } else {
        // Escopo plataforma com podeNavegarCarteira=true (SUPER_ADMIN sempre, ou
        // operador com carteira_empresas:visualizar concedida) -- GET /empresas sem
        // contadorId lista todas as empresas do sistema pra qualquer escopo plataforma.
        listarEmpresas()
          .then((lista) => setCarteira(lista.map((empresa) => ({ ...empresa, ehPropria: empresa.tipo !== 'cliente' }))))
          .catch(() => setCarteira([]))
          .finally(() => setCarregandoCarteira(false));
      }
    }

    carregarCarteira();
    window.addEventListener(EVENTO_CARTEIRA_ATUALIZADA, carregarCarteira);
    return () => window.removeEventListener(EVENTO_CARTEIRA_ATUALIZADA, carregarCarteira);
  }, [podeNavegarCarteira, ehContador]);

  // Plataforma sem nada persistido ainda (primeiro login, ou localStorage limpo) cai no
  // workspace fixo da própria Jota por default -- só nessa hora. Diferente do comportamento
  // antigo (revalidava a cada mount, nunca deixava escolher outra coisa), agora a plataforma
  // tem a mesma UI de troca do contador (seletor do Header) -- uma vez escolhido, persiste
  // igual ao contador, nunca mais força de volta sozinho.
  useEffect(() => {
    if (!ehPlataforma || !usuario || empresaAtivaPersistida) return;
    obterEmpresaInterna()
      .then((empresa) => {
        dispatch(
          definirEmpresaAtiva({ usuarioId: usuario.id, empresa: { id: empresa.id, razaoSocial: empresa.razaoSocial, cnpj: empresa.cnpj } }),
        );
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ehPlataforma, usuario?.id, empresaAtivaPersistida, dispatch]);

  // Se a empresa ativa persistida não existe mais na carteira (ex: removida da carteira
  // do contador, ou excluída do sistema no caso da plataforma), limpa em vez de deixar um
  // id órfão.
  useEffect(() => {
    if (!podeNavegarCarteira || !carteira || !empresaAtivaPersistida) return;
    const aindaExiste = carteira.some((e) => e.id === empresaAtivaPersistida.id);
    if (!aindaExiste) dispatch(limparEmpresaAtiva());
  }, [podeNavegarCarteira, carteira, empresaAtivaPersistida, dispatch]);

  const empresaId = ehContador || ehPlataforma ? empresaAtivaPersistida?.id ?? null : empresaFixaDeUsuarioEmpresa;

  function selecionarEmpresa(empresa) {
    dispatch(
      definirEmpresaAtiva({ usuarioId: usuario.id, empresa: { id: empresa.id, razaoSocial: empresa.razaoSocial, cnpj: empresa.cnpj } }),
    );
  }

  return {
    empresaId,
    empresaAtiva: ehContador || ehPlataforma ? empresaAtivaPersistida : null,
    ehContador,
    // Distinto de ehContador -- usado onde a UI precisa saber "é visão JOTA CONTÁBIL" (ex:
    // título/link do Header), mesmo agora que nem todo escopo plataforma navega carteira.
    ehPlataforma,
    // Só true pra dono do escopo (sempre) ou operador com carteira_empresas:visualizar
    // concedida (opt-in) -- usado pelo Header pra decidir se mostra o seletor de empresa.
    podeNavegarCarteira,
    precisaSelecionarEmpresa: (ehContador || ehPlataforma) && !empresaId,
    carteira: carteira ?? [],
    carregandoCarteira,
    selecionarEmpresa,
  };
}
