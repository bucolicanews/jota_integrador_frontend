import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell, Coins, LogOut, Menu, Settings, User, UserCog } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { useAutenticacao } from '../../hooks/useAutenticacao';
import { useEmpresaAtiva } from '../../hooks/useEmpresaAtiva';
import { ROTULO_PAPEL } from '../../constantes/papeis';
import { EVENTO_SALDO_CREDITOS_ATUALIZADO, obterSaldoCreditos } from '../../servicos/creditos';
import { obterEmpresa } from '../../servicos/empresas';
import { listarContadores } from '../../servicos/contadores';
import { listarNotificacoes, marcarNotificacaoLida } from '../../servicos/notificacoes';
import { obterMeuPerfil } from '../../servicos/perfil';
import { supabase } from '../../servicos/supabase';
import { limparUsuario } from '../../store/autenticacaoSlice';
import { useDispatch } from 'react-redux';
import MenuLateral from './MenuLateral';

// Abaixo disso o indicador fica em alerta (amarelo) -- em 0 fica crítico (vermelho). Não
// tem como saber de antemão quanto uma operação vai custar aqui no header (varia por
// tipo de consulta), então é só um aviso visual pra não ser pego de surpresa, não uma
// garantia de que a próxima ação vai passar.
const SALDO_LIMIAR_ALERTA = 5;

function IndicadorCreditos({ empresaId }: { empresaId: string }) {
  const [saldo, setSaldo] = useState<number | null>(null);

  useEffect(() => {
    let cancelado = false;

    function buscar() {
      obterSaldoCreditos(empresaId)
        .then((dados) => {
          if (!cancelado) setSaldo(dados.saldo);
        })
        .catch(() => {
          if (!cancelado) setSaldo(null);
        });
    }

    buscar();
    window.addEventListener(EVENTO_SALDO_CREDITOS_ATUALIZADO, buscar);
    return () => {
      cancelado = true;
      window.removeEventListener(EVENTO_SALDO_CREDITOS_ATUALIZADO, buscar);
    };
  }, [empresaId]);

  if (saldo === null) return null;

  const critico = saldo <= 0;
  const alerta = saldo > 0 && saldo <= SALDO_LIMIAR_ALERTA;

  return (
    <Link
      to="/creditos"
      className={cn(
        'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-sm font-medium transition-opacity hover:opacity-80',
        critico
          ? 'border-red-300 bg-red-50 text-red-700'
          : alerta
            ? 'border-amber-300 bg-amber-50 text-amber-700'
            : 'border-border bg-muted text-foreground',
      )}
      title={critico ? 'Sem créditos disponíveis -- clique pra comprar' : alerta ? 'Créditos baixos -- clique pra comprar' : 'Créditos disponíveis -- clique pra comprar mais'}
    >
      <Coins className="h-4 w-4" />
      <span>{saldo}</span>
      {critico && <span className="hidden sm:inline">· sem créditos</span>}
    </Link>
  );
}

/** Poll leve (60s) -- não existe realtime/websocket neste app, mesmo padrão não-realtime de todo o resto. */
function Sininho() {
  const [notificacoes, setNotificacoes] = useState<any[]>([]);

  useEffect(() => {
    function buscar() {
      listarNotificacoes()
        .then(setNotificacoes)
        .catch(() => {});
    }
    buscar();
    const intervalo = setInterval(buscar, 60_000);
    return () => clearInterval(intervalo);
  }, []);

  const naoLidas = notificacoes.filter((notificacao) => !notificacao.lida).length;

  async function abrir(notificacao: any) {
    if (notificacao.lida) return;
    try {
      await marcarNotificacaoLida(notificacao.id);
      setNotificacoes((atual) => atual.map((n) => (n.id === notificacao.id ? { ...n, lida: true } : n)));
    } catch {
      // Falha ao marcar como lida não é crítica -- só tenta de novo na próxima abertura.
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label="Notificações">
          <Bell className="h-5 w-5" />
          {naoLidas > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground">
              {naoLidas > 9 ? '9+' : naoLidas}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-80" align="end">
        <DropdownMenuLabel>Notificações</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {notificacoes.length === 0 ? (
          <p className="px-2 py-3 text-center text-sm text-muted-foreground">Nenhuma notificação.</p>
        ) : (
          notificacoes.slice(0, 20).map((notificacao) => (
            <DropdownMenuItem
              key={notificacao.id}
              onClick={() => abrir(notificacao)}
              className={cn('flex flex-col items-start gap-0.5 whitespace-normal', !notificacao.lida && 'bg-muted/50')}
            >
              <span className="text-sm">{notificacao.mensagem}</span>
              <span className="text-xs text-muted-foreground">{new Date(notificacao.criadoEm).toLocaleString('pt-BR')}</span>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function Header() {
  const [sheetAberto, setSheetAberto] = useState(false);
  const { usuario } = useAutenticacao();
  const { empresaId, empresaAtiva, carteira, carregandoCarteira, ehContador, ehPlataforma, podeNavegarCarteira, selecionarEmpresa } = useEmpresaAtiva();
  // Plataforma resolve pro workspace interno fixo da própria Jota (useEmpresaAtiva.js) --
  // isso NÃO é um saldo de créditos de verdade, admin não compra/consome crédito SERPRO,
  // então o indicador nunca aparece pra esse papel.
  const mostrarIndicadorCreditos = Boolean(empresaId) && !ehPlataforma;
  const dispatch = useDispatch();
  const { pathname } = useLocation();
  // "Empresas (todas)" já lista o sistema inteiro com filtro próprio -- o seletor de
  // empresa ativa do Header não tem função ali (nenhuma ação da tela depende dele).
  const ocultarSeletorEmpresa = pathname === '/contabil/empresas-todas';

  // Filtro por contador no seletor de empresa do admin -- carteira da plataforma é o
  // sistema inteiro (listarTodas), fica grande rápido com mais de um contador/cliente.
  const [contadoresFiltro, setContadoresFiltro] = useState<any[]>([]);
  const [filtroContadorId, setFiltroContadorId] = useState('');
  useEffect(() => {
    if (!podeNavegarCarteira || !ehPlataforma) return;
    listarContadores().then(setContadoresFiltro).catch(() => setContadoresFiltro([]));
  }, [podeNavegarCarteira, ehPlataforma]);
  const carteiraFiltrada = filtroContadorId ? carteira.filter((empresa: any) => empresa.contadorId === filtroContadorId) : carteira;

  // Contador e plataforma (admin) têm empresa própria (interna_contador/interna_plataforma)
  // e usam a MESMA tela pra configurar o acesso dela ao SERPRO -- empresário/operador de
  // empresa-cliente não tem configuração própria aqui, não mostra o ícone.
  const rotaConfiguracoes = ehContador || ehPlataforma ? '/contabil/configuracoes-fiscais' : null;

  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [razaoSocialPropria, setRazaoSocialPropria] = useState<string | null>(null);

  useEffect(() => {
    if (!usuario) return;
    obterMeuPerfil()
      .then((dados) => setAvatarUrl(dados.avatarUrl ?? null))
      .catch(() => setAvatarUrl(null));
  }, [usuario]);

  useEffect(() => {
    // Pro empresário/operador da empresa, a razão social da própria empresa identifica
    // melhor "quem é" do que o papel cru (EMPRESARIO_DONO) -- contador/plataforma não tem
    // "a própria empresa" nesse sentido, mantém o rótulo do papel.
    if (ehContador || ehPlataforma || !empresaId) {
      setRazaoSocialPropria(null);
      return;
    }
    obterEmpresa(empresaId)
      .then((dados) => setRazaoSocialPropria(dados.razaoSocial))
      .catch(() => setRazaoSocialPropria(null));
  }, [ehContador, ehPlataforma, empresaId]);

  const rotuloIdentidade = razaoSocialPropria ?? (usuario ? ROTULO_PAPEL[usuario.papel] ?? usuario.papel : '');

  async function sair() {
    await supabase.auth.signOut();
    dispatch(limparUsuario());
  }

  return (
    <header
      className={cn(
        'sticky top-0 z-20 border-b',
        'bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60',
      )}
    >
      <div className="flex h-16 items-center justify-between gap-2 px-3 md:px-8">
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <Sheet open={sheetAberto} onOpenChange={setSheetAberto}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="shrink-0" aria-label="Abrir menu">
                <Menu className="h-6 w-6" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 p-0">
              <MenuLateral onLinkClick={() => setSheetAberto(false)} />
            </SheetContent>
          </Sheet>
          <Link to={ehContador || ehPlataforma ? '/contabil' : '/fiscal'} className="truncate text-base font-bold text-primary sm:text-xl">
            {ehContador || ehPlataforma ? 'JOTA CONTÁBIL' : 'JOTA FISCAL'}
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          {mostrarIndicadorCreditos && <IndicadorCreditos empresaId={empresaId} />}

          {rotaConfiguracoes && (
            <Button variant="ghost" size="icon" asChild aria-label="Configurações">
              <Link to={rotaConfiguracoes}>
                <Settings className="h-5 w-5" />
              </Link>
            </Button>
          )}

          {usuario && <Sininho />}

          {usuario && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-9 w-9 overflow-hidden rounded-full p-0">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="Foto de perfil" className="h-full w-full object-cover" />
                  ) : (
                    <User className="h-5 w-5" />
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="end" forceMount>
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="truncate text-sm font-medium leading-none">{usuario.email}</p>
                    <p className="truncate text-xs leading-none text-primary">{rotuloIdentidade}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/perfil">
                    <UserCog className="mr-2 h-4 w-4" />
                    Meu Perfil
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={sair} className="text-red-500 focus:text-red-600">
                  <LogOut className="mr-2 h-4 w-4" />
                  Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {/* Select de empresa em linha própria, largura total -- antes disputava espaço com
          os ícones na mesma linha e estourava a tela no mobile (bug real, contador logado).
          SUPER_ADMIN literal ganha o mesmo seletor (2026-12-21) -- carteira é o sistema
          inteiro (listarTodas), por isso o filtro por contador ao lado. ADMIN_FINANCEIRO/
          ADMIN_SUPORTE/papel customizado de escopo plataforma NUNCA navegam carteira
          (GET /empresas sem contadorId só atende SUPER_ADMIN) -- workspace fixo, sem
          seletor nenhum, igual EMPRESARIO_DONO. */}
      {podeNavegarCarteira && !ocultarSeletorEmpresa && (
        <div className="space-y-1.5 border-t px-5 py-2">
          {ehPlataforma && (
            <select
              className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm"
              value={filtroContadorId}
              onChange={(evento) => setFiltroContadorId(evento.target.value)}
            >
              <option value="">Todos os contadores</option>
              {contadoresFiltro.map((contador: any) => (
                <option key={contador.id} value={contador.id}>{contador.nome}</option>
              ))}
            </select>
          )}
          <select
            className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm"
            value={empresaAtiva?.id ?? ''}
            disabled={carregandoCarteira}
            onChange={(evento) => {
              const empresa = carteiraFiltrada.find((e: any) => e.id === evento.target.value);
              if (empresa) selecionarEmpresa(empresa);
            }}
          >
            <option value="" disabled>
              {carregandoCarteira ? 'Carregando...' : 'Selecione a empresa'}
            </option>
            {carteiraFiltrada.map((empresa: any) => (
              <option key={empresa.id} value={empresa.id}>
                {empresa.ehPropria ? `${empresa.razaoSocial} (minha contabilidade)` : empresa.razaoSocial}
              </option>
            ))}
          </select>
        </div>
      )}
    </header>
  );
}
