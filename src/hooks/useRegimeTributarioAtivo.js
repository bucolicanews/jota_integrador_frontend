import { useEffect, useState } from 'react';
import { useEmpresaAtiva } from './useEmpresaAtiva';
import { obterEmpresa } from '../servicos/empresas';

/**
 * Regime tributário da empresa ativa -- usado pelo MenuLateral pra esconder seção MEI/
 * Simples Nacional que não combina com o regime real da empresa. `null` enquanto carrega
 * ou quando a empresa ainda não tem regime definido -- nesses casos NUNCA filtra (mesmo
 * princípio de useModulosLicenciados.temModulo: incerto nunca esconde, só confirmado).
 */
export function useRegimeTributarioAtivo() {
  const { empresaId } = useEmpresaAtiva();
  const [regime, setRegime] = useState(null);

  useEffect(() => {
    if (!empresaId) {
      setRegime(null);
      return;
    }
    obterEmpresa(empresaId)
      .then((empresa) => setRegime(empresa.regimeTributario ?? null))
      .catch(() => setRegime(null));
  }, [empresaId]);

  return regime;
}
