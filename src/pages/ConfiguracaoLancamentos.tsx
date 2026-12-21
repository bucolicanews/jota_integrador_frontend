import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Settings2 } from 'lucide-react';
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

const REGIMES_COM_DAS = ['mei', 'simples_nacional'];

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

      {carregando ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : (
        <div className="space-y-4">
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
