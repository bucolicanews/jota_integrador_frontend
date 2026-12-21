import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Settings2, Wand2 } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import SecaoLancamentosDas from '../components/empresas/SecaoLancamentosDas';
import SecaoLancamentosNotasFiscais from '../components/empresas/SecaoLancamentosNotasFiscais';
import SecaoConfiguracaoLancamentoCfop from '../components/empresas/SecaoConfiguracaoLancamentoCfop';
import SecaoLancamentosNfseEmitidas from '../components/empresas/SecaoLancamentosNfseEmitidas';
import SecaoLancamentosFolha from '../components/empresas/SecaoLancamentosFolha';
import SecaoLancamentosEsocial from '../components/empresas/SecaoLancamentosEsocial';
import SecaoConfiguracaoContratos from '../components/empresas/SecaoConfiguracaoContratos';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import { obterEmpresa } from '../servicos/empresas';
import { aplicarConfiguracaoLancamentosPadrao } from '../servicos/configuracaoLancamentosPadrao';
import { showError, showSuccess } from '../utils/toast';

const REGIMES_COM_DAS = ['mei', 'simples_nacional'];

const MODELOS_PLANO_CONTAS = [
  { valor: 'comercio', rotulo: 'Comércio' },
  { valor: 'servico', rotulo: 'Serviço' },
  { valor: 'misto', rotulo: 'Misto (comércio + serviço)' },
  { valor: 'terceiro_setor', rotulo: 'Terceiro setor' },
  { valor: 'fabrica', rotulo: 'Fábrica' },
];

/** Dispara `AplicarConfiguracaoLancamentosPadraoUseCase` (backend) pra empresa já
 * existente -- mesmo preenchimento automático que roda sozinho ao cadastrar empresa nova,
 * aqui como ação manual porque não existe campo `planoContasModelo` salvo na empresa (é só
 * um parâmetro passado na hora da criação). Usuário escolhe o modelo de novo. Idempotente
 * -- cada `salvar` dos 6 módulos substitui a config inteira, pode rodar várias vezes. */
function AplicarConfiguracaoPadrao({ empresaId, aoAplicar }: { empresaId: string; aoAplicar: () => void }) {
  const [modelo, setModelo] = useState('');
  const [aplicando, setAplicando] = useState(false);

  async function aoClicar() {
    if (!modelo) return;
    setAplicando(true);
    try {
      await aplicarConfiguracaoLancamentosPadrao(empresaId, modelo);
      showSuccess('Configuração padrão aplicada. Contas sem correspondência no plano semeado ficaram manuais.');
      aoAplicar();
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível aplicar a configuração padrão');
    } finally {
      setAplicando(false);
    }
  }

  return (
    <div className="mb-4 flex flex-col gap-3 rounded-lg bg-white p-4 shadow sm:flex-row sm:items-center">
      <Wand2 className="hidden h-5 w-5 flex-shrink-0 text-blue-700 sm:block" />
      <div className="flex-1">
        <p className="text-sm font-semibold text-gray-900">Aplicar configuração padrão</p>
        <p className="text-xs text-muted-foreground">
          Preenche DAS, notas fiscais, NFS-e, folha, eSocial e contratos de uma vez, usando o mapeamento do modelo de
          plano de contas escolhido. Substitui a configuração atual de cada módulo.
        </p>
      </div>
      <div className="flex flex-shrink-0 items-center gap-2">
        <select
          value={modelo}
          onChange={(e) => setModelo(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="">Modelo do plano de contas...</option>
          {MODELOS_PLANO_CONTAS.map((m) => (
            <option key={m.valor} value={m.valor}>
              {m.rotulo}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={aoClicar}
          disabled={!modelo || aplicando}
          className="h-9 whitespace-nowrap rounded-md bg-blue-700 px-3 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50"
        >
          {aplicando ? 'Aplicando...' : 'Aplicar'}
        </button>
      </div>
    </div>
  );
}

/** Mesmo bloco de ContabilEmpresaDetalhe (aba "Lançamentos"), versão global -- sem
 * :id na URL, lê a empresa de useEmpresaAtiva() em vez de useParams(). */
function BlocoLancamento({ titulo, rota, aoAbrirModulo, children }: { titulo: string; rota: string; aoAbrirModulo: (rota: string) => void; children: ReactNode }) {
  return (
    <div className="rounded-lg bg-white p-6 shadow">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-gray-900">{titulo}</h2>
        <button type="button" onClick={() => aoAbrirModulo(rota)} className="text-xs font-medium text-blue-700 hover:underline">
          Abrir em {titulo} →
        </button>
      </div>
      {children}
    </div>
  );
}

export default function ConfiguracaoLancamentos() {
  const navegar = useNavigate();
  const { empresaId, empresaAtiva } = useEmpresaAtiva();
  const [regimeTributario, setRegimeTributario] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [versaoAplicada, setVersaoAplicada] = useState(0);

  useEffect(() => {
    if (!empresaId) return;
    setCarregando(true);
    obterEmpresa(empresaId)
      .then((empresa) => setRegimeTributario(empresa.regimeTributario ?? null))
      .finally(() => setCarregando(false));
  }, [empresaId]);

  function aoAbrirModulo(rota: string) {
    navegar(rota);
  }

  if (!empresaId) return null;

  return (
    <LayoutPrincipal>
      <div className="mb-6">
        <h1 className="flex items-center text-2xl font-bold md:text-3xl">
          <Settings2 className="mr-2 h-6 w-6" /> Configuração de Lançamentos
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {empresaAtiva?.razaoSocial ?? 'Empresa selecionada'} -- configuração automática de DAS, notas fiscais, NFS-e,
          folha, eSocial e contratos num só lugar. Cada bloco abre o módulo completo pra consultar pendências e histórico.
        </p>
      </div>

      <AplicarConfiguracaoPadrao empresaId={empresaId} aoAplicar={() => setVersaoAplicada((v) => v + 1)} />

      {carregando ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : (
        <div key={versaoAplicada} className="space-y-4">
          {REGIMES_COM_DAS.includes(regimeTributario ?? '') && (
            <BlocoLancamento titulo="DAS" rota="/das" aoAbrirModulo={aoAbrirModulo}>
              <SecaoLancamentosDas empresaId={empresaId} />
            </BlocoLancamento>
          )}
          <BlocoLancamento titulo="Notas fiscais (compra/venda)" rota="/notas-fiscais" aoAbrirModulo={aoAbrirModulo}>
            <SecaoLancamentosNotasFiscais empresaId={empresaId} />
            <div className="mt-4 border-t border-gray-100 pt-4">
              <SecaoConfiguracaoLancamentoCfop empresaId={empresaId} />
            </div>
          </BlocoLancamento>
          <BlocoLancamento titulo="NFS-e emitidas" rota="/nfse-emitidas" aoAbrirModulo={aoAbrirModulo}>
            <SecaoLancamentosNfseEmitidas empresaId={empresaId} />
          </BlocoLancamento>
          <BlocoLancamento titulo="Folha de pagamento" rota="/folha-pagamento" aoAbrirModulo={aoAbrirModulo}>
            <SecaoLancamentosFolha empresaId={empresaId} />
          </BlocoLancamento>
          <BlocoLancamento titulo="eSocial" rota="/esocial" aoAbrirModulo={aoAbrirModulo}>
            <SecaoLancamentosEsocial empresaId={empresaId} />
          </BlocoLancamento>
          <BlocoLancamento titulo="Contratos" rota="/contratos/configuracao" aoAbrirModulo={aoAbrirModulo}>
            <SecaoConfiguracaoContratos empresaId={empresaId} />
          </BlocoLancamento>
        </div>
      )}
    </LayoutPrincipal>
  );
}
