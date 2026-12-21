import { Link } from 'react-router-dom';
import { ArrowLeft, Settings2 } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import SecaoConfiguracaoContratos from '../components/empresas/SecaoConfiguracaoContratos';

export default function ContratoConfiguracao() {
  const { empresaId } = useEmpresaAtiva();

  if (!empresaId) return null;

  return (
    <LayoutPrincipal>
      <div className="mb-6">
        <Link to="/contratos" className="mb-1 flex items-center text-sm text-muted-foreground hover:underline">
          <ArrowLeft className="mr-1 h-3.5 w-3.5" /> Voltar pra Contratos
        </Link>
        <h1 className="flex items-center text-2xl font-bold md:text-3xl">
          <Settings2 className="mr-2 h-6 w-6" /> Configuração de Contratos
        </h1>
      </div>

      <SecaoConfiguracaoContratos empresaId={empresaId} />
    </LayoutPrincipal>
  );
}
