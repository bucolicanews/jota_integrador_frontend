import { useState } from 'react';
import { Bot } from 'lucide-react';
import LayoutPrincipal from '../../components/layout/LayoutPrincipal';
import SecaoConfiguracaoAgenteEmpresa from '../../components/empresas/SecaoConfiguracaoAgenteEmpresa';
import SecaoConfiguracaoLlm from '../../components/empresas/SecaoConfiguracaoLlm';
import SecaoVinculoTelegram from '../../components/empresas/SecaoVinculoTelegram';
import SecaoMapeamentosCategoriaConta from '../../components/empresas/SecaoMapeamentosCategoriaConta';
import { useEmpresaAtiva } from '../../hooks/useEmpresaAtiva';

const ABAS = [
  { id: 'geral', rotulo: 'Geral' },
  { id: 'llm', rotulo: 'Provedores de LLM' },
  { id: 'telegram', rotulo: 'Telegram' },
  { id: 'categorias', rotulo: 'Categorias -- conta' },
];

export default function ConfiguracoesAgenteComprovantes() {
  const { empresaId } = useEmpresaAtiva();
  const [abaAtiva, setAbaAtiva] = useState('geral');

  if (!empresaId) return null;

  return (
    <LayoutPrincipal>
      <div className="mx-auto max-w-3xl">
        <h1 className="mb-1 flex items-center text-xl font-semibold text-gray-900">
          <Bot className="mr-2 h-5 w-5" /> Agente de Comprovantes
        </h1>
        <p className="mb-6 text-sm text-gray-500">
          Configure o provedor de LLM e o vínculo com o bot do Telegram pra ler comprovantes de pagamento automaticamente.
        </p>

        <div className="mb-4 border-b border-gray-200">
          <div className="flex flex-col items-center gap-1 sm:flex-row sm:flex-wrap">
            {ABAS.map((aba) => (
              <button
                key={aba.id}
                type="button"
                onClick={() => setAbaAtiva(aba.id)}
                className={`w-[95%] whitespace-normal border-b-2 px-3 py-2 text-sm font-medium sm:w-auto sm:shrink-0 sm:whitespace-nowrap ${
                  abaAtiva === aba.id ? 'border-blue-600 text-blue-700' : 'border-transparent text-gray-600 hover:text-gray-900'
                }`}
              >
                {aba.rotulo}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-lg bg-white p-6 shadow">
          {abaAtiva === 'geral' && <SecaoConfiguracaoAgenteEmpresa empresaId={empresaId} />}
          {abaAtiva === 'llm' && <SecaoConfiguracaoLlm empresaId={empresaId} />}
          {abaAtiva === 'telegram' && <SecaoVinculoTelegram empresaId={empresaId} />}
          {abaAtiva === 'categorias' && <SecaoMapeamentosCategoriaConta empresaId={empresaId} />}
        </div>
      </div>
    </LayoutPrincipal>
  );
}
