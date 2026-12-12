import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAutenticacao } from './useAutenticacao';
import { listarEmpresas, obterEmpresaInterna } from '../servicos/empresas';
import { definirEmpresaAtiva, limparEmpresaAtiva } from '../store/empresaAtivaSlice';

// Espelha ehPapelDePlataforma/PAPEIS_PLATAFORMA do backend (auth/dominio/papel.ts).
const PAPEIS_PLATAFORMA = ['SUPER_ADMIN', 'ADMIN_FINANCEIRO', 'ADMIN_SUPORTE'];
const PAPEIS_CONTADOR = ['CONTADOR_DONO', 'OPERADOR_CONTADOR'];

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
 * não têm carteira nenhuma pra escolher -- caem direto no workspace fixo da própria Jota
 * (empresa tipo='interna_plataforma'), resolvido uma vez via GET /empresas/interna.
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

  const ehContador = Boolean(usuario && PAPEIS_CONTADOR.includes(usuario.papel));
  const ehPlataforma = Boolean(usuario && PAPEIS_PLATAFORMA.includes(usuario.papel));
  const empresaFixaDeUsuarioEmpresa = !ehContador && !ehPlataforma ? usuario?.empresaId ?? null : null;

  // Dono trocou (outro usuário logado nesse navegador, ou nenhum usuário ainda) --
  // descarta o resíduo do usuário anterior em vez de deixar reaproveitável por engano.
  useEffect(() => {
    if (!usuario) return;
    if (persistido.usuarioId && persistido.usuarioId !== usuario.id) {
      dispatch(limparEmpresaAtiva());
    }
  }, [usuario, persistido.usuarioId, dispatch]);

  // Carteira de clientes + a própria empresa do contador (tipo='interna_contador', nunca
  // vem em listarEmpresas() -- é a contabilidade do próprio escritório, não um cliente)
  // na mesma lista, pra ele poder selecionar "a si mesmo" no mesmo seletor do Header.
  useEffect(() => {
    if (!ehContador) return;

    function carregarCarteira() {
      setCarregandoCarteira(true);
      Promise.all([listarEmpresas().catch(() => []), obterEmpresaInterna().catch(() => null)])
        .then(([lista, propria]) => setCarteira(propria ? [{ ...propria, ehPropria: true }, ...lista] : lista))
        .finally(() => setCarregandoCarteira(false));
    }

    carregarCarteira();
    window.addEventListener(EVENTO_CARTEIRA_ATUALIZADA, carregarCarteira);
    return () => window.removeEventListener(EVENTO_CARTEIRA_ATUALIZADA, carregarCarteira);
  }, [ehContador]);

  // Plataforma não escolhe nada -- sempre revalida o workspace fixo contra o backend a
  // cada mount, mesmo já havendo algo persistido: diferente do contador (que tem uma
  // carteira pra escolher e por isso pode confiar no id salvo até ele sair da lista),
  // aqui NUNCA houve uma UI de troca -- qualquer valor persistido divergente do que
  // `obterEmpresaInterna()` resolve agora é sempre um resíduo stale (ex: de uma sessão
  // de teste anterior), nunca uma escolha válida do usuário. Bug real encontrado em
  // 2026-11-09: admin via banco cadastrado numa empresa errada em /bancos (usa este
  // hook) enquanto Configurações Fiscais > PagBank (chama obterEmpresaInterna() direto,
  // sem este hook) mostrava a empresa certa.
  useEffect(() => {
    if (!ehPlataforma || !usuario) return;
    setCarregandoCarteira(true);
    obterEmpresaInterna()
      .then((empresa) => {
        if (empresaAtivaPersistida?.id === empresa.id) return;
        dispatch(
          definirEmpresaAtiva({ usuarioId: usuario.id, empresa: { id: empresa.id, razaoSocial: empresa.razaoSocial, cnpj: empresa.cnpj } }),
        );
      })
      .catch(() => {})
      .finally(() => setCarregandoCarteira(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ehPlataforma, usuario?.id, dispatch]);

  // Se a empresa ativa persistida não existe mais na carteira (ex: foi removida da
  // carteira deste contador), limpa em vez de deixar um id órfão. Só vale pra contador --
  // a plataforma sempre resolve pro mesmo workspace fixo, nunca precisa revalidar contra lista.
  useEffect(() => {
    if (!ehContador || !carteira || !empresaAtivaPersistida) return;
    const aindaExiste = carteira.some((e) => e.id === empresaAtivaPersistida.id);
    if (!aindaExiste) dispatch(limparEmpresaAtiva());
  }, [ehContador, carteira, empresaAtivaPersistida, dispatch]);

  const empresaId = ehContador || ehPlataforma ? empresaAtivaPersistida?.id ?? null : empresaFixaDeUsuarioEmpresa;

  function selecionarEmpresa(empresa) {
    dispatch(
      definirEmpresaAtiva({ usuarioId: usuario.id, empresa: { id: empresa.id, razaoSocial: empresa.razaoSocial, cnpj: empresa.cnpj } }),
    );
  }

  return {
    empresaId,
    empresaAtiva: ehContador ? empresaAtivaPersistida : null,
    ehContador,
    // Distinto de ehContador -- usado só onde a UI precisa saber "é visão JOTA CONTÁBIL"
    // sem necessariamente ter carteira pra escolher (ex: título/link do Header).
    ehPlataforma,
    precisaSelecionarEmpresa: (ehContador || ehPlataforma) && !empresaId,
    carteira: carteira ?? [],
    carregandoCarteira,
    selecionarEmpresa,
  };
}
