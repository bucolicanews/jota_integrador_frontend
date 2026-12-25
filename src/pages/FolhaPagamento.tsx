import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Users } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import SecaoFuncionariosFolha from '../components/empresas/SecaoFuncionariosFolha';
import SecaoCalcularFolha from '../components/empresas/SecaoCalcularFolha';
import SecaoRubricasFolha from '../components/empresas/SecaoRubricasFolha';
import SecaoConfiguracaoFolha from '../components/empresas/SecaoConfiguracaoFolha';
import SecaoLancamentosFolha from '../components/empresas/SecaoLancamentosFolha';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';

export default function FolhaPagamento() {
  const { empresaId } = useEmpresaAtiva();
  const location = useLocation();
  // PainelFolha navega pra cá já apontando a aba certa (ex: card "Funcionários ativos" ->
  // aba "funcionarios") -- sem isso cairia sempre em "calcular", obrigando 1 clique a mais.
  const [abaAtiva, setAbaAtiva] = useState((location.state as { abaInicial?: string } | null)?.abaInicial ?? 'calcular');

  if (!empresaId) return null;

  return (
    <LayoutPrincipal>
      <h1 className="mb-6 flex items-center text-2xl font-bold md:text-3xl">
        <Users className="mr-2 h-6 w-6" /> Folha de Pagamento
      </h1>

      <Tabs value={abaAtiva} onValueChange={setAbaAtiva}>
        <TabsList className="mb-4 flex h-auto w-full flex-col items-center gap-1.5 sm:flex-row sm:flex-wrap sm:justify-start">
          <TabsTrigger value="calcular" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
            Calcular Folha
          </TabsTrigger>
          <TabsTrigger value="funcionarios" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
            Funcionários
          </TabsTrigger>
          <TabsTrigger value="rubricas" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
            Rubricas
          </TabsTrigger>
          <TabsTrigger value="configuracao" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
            Configuração
          </TabsTrigger>
        </TabsList>

        <TabsContent value="calcular">
          <SecaoCalcularFolha empresaId={empresaId} aoAbrirConfiguracao={() => setAbaAtiva('configuracao')} />
        </TabsContent>

        <TabsContent value="funcionarios">
          <SecaoFuncionariosFolha empresaId={empresaId} />
        </TabsContent>

        <TabsContent value="rubricas">
          <SecaoRubricasFolha empresaId={empresaId} />
        </TabsContent>

        <TabsContent value="configuracao" className="space-y-6">
          <div>
            <h2 className="mb-2 text-lg font-semibold">Parâmetros da folha</h2>
            <SecaoConfiguracaoFolha empresaId={empresaId} />
          </div>
          <div>
            <h2 className="mb-2 text-lg font-semibold">Contas do lançamento automático</h2>
            <SecaoLancamentosFolha empresaId={empresaId} />
          </div>
        </TabsContent>
      </Tabs>
    </LayoutPrincipal>
  );
}
