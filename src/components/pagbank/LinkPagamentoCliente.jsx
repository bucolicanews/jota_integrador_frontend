import { useState } from 'react';

/**
 * Intenção de pagamento já criada (sem método) pro fluxo "cliente paga depois" -- em vez
 * de travar o contador escolhendo PIX na hora, dá duas formas de levar o cliente até a
 * própria página dele (`/minha-assinatura`, self-service, ele já tem login) pra escolher
 * PIX ou cartão: mandar por e-mail (Resend, de verdade) ou copiar o link e mandar manual
 * (WhatsApp etc). Substitui o mailto/PIX travado que existia antes aqui.
 */
export default function LinkPagamentoCliente({ linkPagamento, onEnviarEmail }) {
  const [email, setEmail] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [emailEnviado, setEmailEnviado] = useState(false);
  const [erro, setErro] = useState(null);
  const [mostrarLink, setMostrarLink] = useState(false);
  const [copiado, setCopiado] = useState(false);

  async function enviar() {
    setEnviando(true);
    setErro(null);
    try {
      await onEnviarEmail(email);
      setEmailEnviado(true);
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message);
    } finally {
      setEnviando(false);
    }
  }

  function copiar() {
    navigator.clipboard.writeText(linkPagamento);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }

  return (
    <div className="mt-3 space-y-3 rounded-md border border-blue-200 bg-blue-50 p-3">
      <p className="text-xs text-blue-800">
        Link de pagamento gerado -- o cliente escolhe PIX ou cartão na própria página dele.
      </p>

      {erro && <p className="text-xs text-red-600">{erro}</p>}

      {emailEnviado ? (
        <p className="text-xs font-medium text-green-700">✅ E-mail enviado pra {email}.</p>
      ) : (
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[160px] flex-1">
            <label className="mb-1 block text-xs font-medium text-gray-700">E-mail do cliente</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
            />
          </div>
          <button
            type="button"
            onClick={enviar}
            disabled={!email || enviando}
            className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {enviando ? 'Enviando...' : 'Enviar por e-mail'}
          </button>
        </div>
      )}

      <div>
        <button type="button" onClick={() => setMostrarLink((v) => !v)} className="text-xs font-medium text-blue-700 hover:underline">
          {mostrarLink ? 'Esconder link' : 'Mostrar link de pagamento'}
        </button>
        {mostrarLink && (
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <input
              readOnly
              value={linkPagamento}
              onClick={(e) => e.target.select()}
              className="min-w-0 flex-1 rounded-md border border-gray-300 bg-white px-2 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={copiar}
              className="shrink-0 rounded-md border border-gray-300 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              {copiado ? 'Copiado!' : 'Copiar'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
