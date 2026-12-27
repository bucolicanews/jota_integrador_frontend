import { useState } from 'react';
import { gerarCodigoVinculoTelegram } from '../../servicos/agenteComprovantes';

function formatarExpiracao(iso) {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

/**
 * Bot é ÚNICO da plataforma (nunca um bot por empresa) -- vincular é mandar um código de
 * uso único pro bot, que resolve qual empresa é esse chat. Mesmo padrão de status+ação da
 * SecaoProcuracaoSerpro, mas aqui não há leitura de status ainda (Fase 1 só gera o
 * código -- confirmar se vinculou de fato é Fase 2, quando o webhook existir).
 */
export default function SecaoVinculoTelegram({ empresaId }) {
  const [gerando, setGerando] = useState(false);
  const [codigo, setCodigo] = useState(null);
  const [erro, setErro] = useState(null);

  async function aoGerarCodigo() {
    setGerando(true);
    setErro(null);
    try {
      const resultado = await gerarCodigoVinculoTelegram(empresaId);
      setCodigo(resultado);
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message ?? 'Não foi possível gerar o código');
    } finally {
      setGerando(false);
    }
  }

  return (
    <div>
      <h2 className="mb-2 text-sm font-semibold text-gray-900">Vínculo com o Telegram</h2>
      <p className="mb-4 text-sm text-gray-600">
        O bot é único da plataforma -- gere um código de uso único abaixo e mande ele pro bot no Telegram pra vincular essa empresa ao seu chat.
      </p>

      {erro && <p className="mb-3 rounded-md bg-red-50 p-3 text-sm text-red-700">{erro}</p>}

      <button
        type="button"
        onClick={aoGerarCodigo}
        disabled={gerando}
        className="rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
      >
        {gerando ? 'Gerando...' : 'Gerar código de vinculação'}
      </button>

      {codigo && (
        <div className="mt-4 rounded-md bg-blue-50 p-4 text-sm text-blue-900">
          <p>
            No Telegram, mande pro bot: <code className="rounded bg-white px-1.5 py-0.5 font-mono">/vincular {codigo.codigo}</code>
          </p>
          <p className="mt-1 text-xs text-blue-700">Válido até {formatarExpiracao(codigo.expiraEm)} -- gere outro se expirar.</p>
        </div>
      )}
    </div>
  );
}
