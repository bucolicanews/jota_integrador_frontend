import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { listarPermissoesUsuario } from '../servicos/usuarios';
import { useModulosLicenciados } from './useModulosLicenciados';

// Escopo de plataforma sempre passa na checagem de módulo (a empresa interna_plataforma
// não tem licença no sentido comercial) -- mesmo bypass que já existia duplicado dentro
// de MenuLateral.tsx antes desta extração (2026-12-24).
const PAPEIS_PLATAFORMA = ['SUPER_ADMIN', 'ADMIN_FINANCEIRO', 'ADMIN_SUPORTE'];

/**
 * Única fonte de verdade pra "este usuário pode ver X" combinando módulo licenciado
 * (empresa) + permissão granular concedida (usuário) -- MenuLateral e qualquer tela que
 * mostre dado sensível (ex: Painel financeiro) usam isso, nunca reimplementam a checagem.
 * `podeVer(modulo, recurso)`: módulo e/ou recurso podem ser omitidos se não se aplicam.
 */
export function usePermissaoRecurso() {
  const { usuario } = useSelector((state) => state.autenticacao);
  const { temModulo, carregando: carregandoModulos } = useModulosLicenciados();
  // Espelha papelExigeChecagemGranular() do backend (src/auth/dominio/permissao.ts) --
  // deriva do claim nunca_restringe, nunca lista fixa de nome de papel.
  const restrito = !!usuario && !usuario.nuncaRestringe;

  // null enquanto não sabe (carregando ou não-restrito) -- quem chama trata null/undefined
  // como "ainda não resolvido", nunca mostra nem esconde de relance.
  const [minhasPermissoes, setMinhasPermissoes] = useState(null);

  useEffect(() => {
    if (!restrito || !usuario?.id) {
      setMinhasPermissoes(null);
      return;
    }
    listarPermissoesUsuario(usuario.id)
      .then((dados) => setMinhasPermissoes(new Set(dados.concedidas.map((p) => p.chave))))
      .catch(() => setMinhasPermissoes(new Set()));
  }, [restrito, usuario?.id]);

  function podeVer(modulo, recurso) {
    const moduloOk = !modulo || PAPEIS_PLATAFORMA.includes(usuario?.papel) || temModulo(modulo);
    const recursoOk = !recurso || !restrito || (minhasPermissoes?.has(`${recurso}:visualizar`) ?? false);
    return moduloOk && recursoOk;
  }

  return {
    podeVer,
    restrito,
    carregandoPermissoes: restrito && minhasPermissoes === null,
    // Junta os dois "ainda não sei" (permissão do usuário + módulo da empresa ativa) --
    // quem decide algo importante com base em podeVer() (ex: redirecionamento inicial)
    // precisa esperar os dois, senão decide em cima de um `temModulo` otimista (true
    // enquanto carrega, ver useModulosLicenciados) e troca de rota de relance depois.
    carregando: (restrito && minhasPermissoes === null) || carregandoModulos,
  };
}
