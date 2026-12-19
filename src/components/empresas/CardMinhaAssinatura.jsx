import { useEffect, useState } from 'react';
import {
  escolherMetodoPagamentoMinhaAssinatura,
  iniciarMinhaAssinatura,
  listarMeusPlanosRevendaCreditos,
  obterMeuPagamentoPendente,
  obterMinhaAssinatura,
  verificarMeuPagamentoAssinatura,
} from '../../servicos/assinatura';
import FormularioCheckoutPagbank from '../pagbank/FormularioCheckoutPagbank';

const formatarMoeda = (valor) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor ?? 0);
const formatarData = (iso) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : null);

const ROTULO_STATUS = {
  ativa: { texto: 'Ativa', cor: 'text-green-700 bg-green-50' },
  vencida: { texto: 'Vencida', cor: 'text-red-700 bg-red-50' },
  bloqueada: { texto: 'Bloqueada', cor: 'text-red-700 bg-red-50' },
  cancelada: { texto: 'Cancelada', cor: 'text-gray-700 bg-gray-100' },
};

/**
 * Assinatura de créditos SERPRO -- a empresa vê o status atual e, se quiser assinar ou
 * trocar de plano, escolhe direto do catálogo de revenda do PRÓPRIO contador (self-service,
 * sem precisar que ele inicie a cobrança). Mesmo padrão de PIX de CardComprarCreditosAvulsos.
 */
export default function CardMinhaAssinatura({ empresaId }) {
  const [assinatura, setAssinatura] = useState(undefined); // undefined = carregando, null = nenhuma
  const [planos, setPlanos] = useState(null);
  const [erro, setErro] = useState(null);
  const [planoSelecionado, setPlanoSelecionado] = useState(null);
  const [processando, setProcessando] = useState(false);
  const [resultadoPix, setResultadoPix] = useState(null);
  const [pagamentoPendente, setPagamentoPendente] = useState(undefined); // undefined = carregando, null = nenhum
  const [processandoMetodo, setProcessandoMetodo] = useState(false);
  const [resultadoEscolhaMetodo, setResultadoEscolhaMetodo] = useState(null);

  function carregar() {
    Promise.all([obterMinhaAssinatura(empresaId), listarMeusPlanosRevendaCreditos(empresaId), obterMeuPagamentoPendente(empresaId)])
      .then(([dadosAssinatura, listaPlanos, pendente]) => {
        setAssinatura(dadosAssinatura);
        setPlanos(listaPlanos);
        setPagamentoPendente(pendente);
      })
      .catch((e) => setErro(e.message));
  }
  useEffect(carregar, [empresaId]);

  async function aoEscolherMetodo(dados) {
    setProcessandoMetodo(true);
    try {
      const resultado = await escolherMetodoPagamentoMinhaAssinatura(empresaId, pagamentoPendente.id, {
        metodo: dados.metodo,
        cardEncrypted: dados.cardEncrypted,
        installments: dados.installments,
        customerEmail: dados.customerEmail,
      });
      setResultadoEscolhaMetodo(resultado);
    } catch (e) {
      setErro(e.message);
    } finally {
      setProcessandoMetodo(false);
    }
  }

  async function aoVerificarMeuPix(pagamentoId) {
    const atualizado = await verificarMeuPagamentoAssinatura(empresaId, pagamentoId);
    return atualizado.status === 'pago';
  }

  async function aoMeuPixConfirmado() {
    setResultadoEscolhaMetodo(null);
    setResultadoPix(null);
    setPlanoSelecionado(null);
    carregar();
  }

  async function aoAssinar(dados) {
    setProcessando(true);
    try {
      const resultado = await iniciarMinhaAssinatura(empresaId, {
        planoId: planoSelecionado.planoId,
        metodo: dados.metodo,
        cardEncrypted: dados.cardEncrypted,
        installments: dados.installments,
        customerEmail: dados.customerEmail,
      });
      setResultadoPix(resultado);
    } catch (e) {
      setErro(e.message);
    } finally {
      setProcessando(false);
    }
  }

  if (erro) return <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{erro}</p>;
  if (assinatura === undefined || planos === null || pagamentoPendente === undefined) {
    return <p className="text-sm text-gray-500">Carregando...</p>;
  }

  // Backend marca 'vencida' por cron de hora em hora (AssinaturasVencimentoCron) -- essa
  // segunda checagem por data cobre só a janela de atraso entre o fim_em passar e o
  // cron rodar de novo.
  const vencida = Boolean(
    assinatura?.status === 'vencida' ||
      (assinatura?.status === 'ativa' && assinatura.fimEm && new Date(assinatura.fimEm) < new Date()),
  );
  const badge = assinatura ? ROTULO_STATUS[assinatura.status] ?? { texto: assinatura.status, cor: 'text-gray-700 bg-gray-100' } : null;
  // planoNome vem direto do backend (join por planoId) -- nunca fica vazio, diferente de
  // cruzar com o catálogo de revenda (planoRevendaId pode ser null, ex: "Ativar sem
  // cobrar" do admin -- bug real reportado: aparecia "Plano: —" mesmo com plano ativo).
  const validade = formatarData(assinatura?.fimEm);

  return (
    <div className="space-y-3">
      {assinatura ? (
        <div className={`rounded-md p-3 ${vencida ? 'bg-red-50' : 'bg-gray-50'}`}>
          <p className="text-sm text-gray-600">
            Status:{' '}
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${badge.cor}`}>{badge.texto}</span>
          </p>
          <p className="mt-1 text-sm font-semibold text-gray-900">Plano: {assinatura.planoNome ?? '—'}</p>
          {validade && (
            <p className={`text-xs ${vencida ? 'font-medium text-red-700' : 'text-gray-500'}`}>
              {vencida ? `Venceu em ${validade} -- renove abaixo pra continuar consultando` : `Válida até ${validade}`}
            </p>
          )}
        </div>
      ) : (
        <p className="text-sm text-gray-600">Nenhuma assinatura ainda.</p>
      )}

      {/* Já existe uma cobrança gerada (por ela mesma ou pelo contador, "cliente paga
          depois") -- mostra pra pagar/continuar, nunca deixa escolher outro plano em
          paralelo (o backend só permite 1 pendente por empresa). Sem pagbankOrderId ainda =
          o contador só criou a intenção (link/e-mail) -- ela escolhe PIX/cartão aqui. */}
      {pagamentoPendente && !pagamentoPendente.pagbankOrderId && !resultadoEscolhaMetodo && (
        <FormularioCheckoutPagbank
          enviando={processandoMetodo}
          rotuloConfirmarPix="Gerar PIX"
          rotuloConfirmarCartao="Pagar com cartão"
          onCancelar={() => {}}
          onConfirmar={aoEscolherMetodo}
        />
      )}
      {pagamentoPendente && !pagamentoPendente.pagbankOrderId && resultadoEscolhaMetodo && (
        <FormularioCheckoutPagbank
          resultado={resultadoEscolhaMetodo}
          onConfirmar={() => {}}
          onCancelar={() => {}}
          onVerificarPix={aoVerificarMeuPix}
          onPixConfirmado={aoMeuPixConfirmado}
        />
      )}
      {pagamentoPendente && pagamentoPendente.pagbankOrderId && (
        <FormularioCheckoutPagbank
          resultado={pagamentoPendente}
          onConfirmar={() => {}}
          onCancelar={() => {}}
          onVerificarPix={aoVerificarMeuPix}
          onPixConfirmado={aoMeuPixConfirmado}
        />
      )}

      {!pagamentoPendente && (
        planos.length === 0 ? (
          <p className="text-sm text-gray-500">Seu contador ainda não cadastrou nenhum plano de revenda pra você assinar por conta própria -- fale com ele.</p>
        ) : (
          <>
            <p className={`text-xs font-medium uppercase tracking-wide ${vencida ? 'text-red-600' : 'text-gray-500'}`}>
              {vencida ? 'Renovar agora' : assinatura ? 'Renovar ou trocar de plano' : 'Assinar'} (vendido pelo seu contador)
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {planos.map((p) => {
                const ehAtual = p.planoRevendaId === assinatura?.planoRevendaId;
                return (
                  <button
                    key={p.planoRevendaId}
                    onClick={() => {
                      setPlanoSelecionado(p);
                      setResultadoPix(null);
                    }}
                    className={`rounded-md border p-3 text-left ${planoSelecionado?.planoRevendaId === p.planoRevendaId ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:bg-gray-50'}`}
                  >
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-gray-900">
                      {p.nome}
                      {ehAtual && <span className="rounded-full bg-green-100 px-1.5 py-0.5 text-xs font-medium text-green-700">Atual</span>}
                    </p>
                    <p className="text-sm text-gray-600">
                      {formatarMoeda(p.valorVenda)} / {p.periodicidade === 'mensal' ? 'mês' : p.periodicidade === 'anual' ? 'ano' : p.periodicidade}
                    </p>
                  </button>
                );
              })}
            </div>
          </>
        )
      )}

      {!pagamentoPendente && planoSelecionado && (
        <FormularioCheckoutPagbank
          enviando={processando}
          resultado={resultadoPix}
          onCancelar={() => setPlanoSelecionado(null)}
          onConfirmar={aoAssinar}
          rotuloConfirmarPix="Gerar PIX"
          rotuloConfirmarCartao="Assinar com cartão"
          onVerificarPix={aoVerificarMeuPix}
          onPixConfirmado={aoMeuPixConfirmado}
        />
      )}
    </div>
  );
}
