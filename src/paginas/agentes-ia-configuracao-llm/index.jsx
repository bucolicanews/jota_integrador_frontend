import { BrainCircuit } from 'lucide-react';
import LayoutPrincipal from '../../components/layout/LayoutPrincipal';
import SecaoLlmProprioAgentesIa from '../../components/empresas/SecaoLlmProprioAgentesIa';
import { useEmpresaAtiva } from '../../hooks/useEmpresaAtiva';

export default function AgentesIaConfiguracaoLlm() {
  const { empresaId } = useEmpresaAtiva();

  if (!empresaId) return null;

  return (
    <LayoutPrincipal>
      <div className="mx-auto max-w-3xl">
        <h1 className="mb-1 flex items-center text-xl font-semibold text-gray-900">
          <BrainCircuit className="mr-2 h-5 w-5" /> Agentes de IA -- minha chave de LLM
        </h1>
        <p className="mb-6 text-sm text-gray-500">
          Configure sua própria chave de LLM pra usar nos agentes de IA desta empresa, sem depender (nem pagar
          crédito) da cadeia global da plataforma.
        </p>

        <div className="rounded-lg bg-white p-6 shadow">
          <SecaoLlmProprioAgentesIa empresaId={empresaId} />
        </div>
      </div>
    </LayoutPrincipal>
  );
}
