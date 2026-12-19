import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import LayoutPrincipal from '../../components/layout/LayoutPrincipal';
import FormularioCheckoutPagbank from '../../components/pagbank/FormularioCheckoutPagbank';
import LinkPagamentoCliente from '../../components/pagbank/LinkPagamentoCliente';
import { useEmpresaAtiva } from '../../hooks/useEmpresaAtiva';
import { obterEmpresa } from '../../servicos/empresas';
import {
  ativarAssinaturaManual,
  bloquearAssinatura,
  cancelarAssinatura,
  iniciarPagamentoAssinatura,
  listarPagamentosAssinatura,
  listarPlanos,
  listarPlanosRevendaCreditos,
  obterAssinatura,
  enviarEmailLinkPagamentoAssinatura,
  revogarPagamentoAssinatura,
  verificarPagamentoAssinatura,
} from '../../servicos/assinatura';

const STATUS_ASSINATURA = {
  ativa: { rotulo: 'Ativa', cor: 'bg-green-50 text-green-700', icone: '🟢' },
  vencida: { rotulo: 'Vencida', cor: 'bg-red-50 text-red-700', icone: '🔴' },
  bloqueada: { rotulo: 'Bloqueada', cor: 'bg-amber-50 text-amber-700', icone: '🟡' },
  cancelada: { rotulo: 'Cancelada', cor: 'bg-gray-100 text-gray-600', icone: '⚪' },
};

const STATUS_PAGAMENTO = {
  pendente: { rotulo: 'Pendente', cor: 'bg-amber-50 text-amber-700', icone: '🟡' },
  pago: { rotulo: 'Pago', cor: 'bg-green-50 text-green-700', icone: '🟢' },
  falhou: { rotulo: 'Falhou/Revogado', cor: 'bg-gray-100 text-gray-600', icone: '⚪' },
};

const formatarMoeda = (valor) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor ?? 0);
const formatarData = (iso) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '—');
const formatarDataHora = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR') : '—');

/**
 * Lista de pagamentos da assinatura -- mesmo card/ações de CardGerenciarPlanoAssinatura
 * (verificar na PagBank / revogar pendente), só que em aba própria aqui porque a tela cheia
 * de /contabil/assinatura já tem um grid de planos grande demais pra empilhar tudo numa
 * coisa só. Cada item é um card empilhado (não uma linha só) -- uma linha com
 * status+método+valor+data+2 botões "ficaria espremida" no celular (mesmo bug já visto em
 * outras telas, ver feedback_mobile_forms_pattern).
 */
function ListaPagamentos({ pagamentos, processandoPagamentoId, onVerificar, onRevogar }) {
  if (pagamentos.length === 0) {
    return <p className="rounded-lg bg-white p-6 text-sm text-gray-500 shadow">Nenhum pagamento registrado ainda.</p>;
  }

  return (
    <ul className="space-y-2">
      {pagamentos.map((pagamento) => {
        const infoStatus = STATUS_PAGAMENTO[pagamento.status];
        const processandoEste = processandoPagamentoId === pagamento.id;
        return (
          <li key={pagamento.id} className="rounded-lg bg-white p-4 shadow">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${infoStatus.cor}`}>
                {infoStatus.icone} {infoStatus.rotulo}
              </span>
              <span className="min-w-0 break-words text-sm text-gray-700">
                {pagamento.metodo === 'pix' ? 'PIX' : 'Cartão'} -- {formatarMoeda(pagamento.valorTotal)}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-gray-500">{formatarDataHora(pagamento.criadoEm)}</span>
              {pagamento.status === 'pendente' && (
                <span className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onVerificar(pagamento.id)}
                    disabled={processandoEste}
                    className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                  >
                    {processandoEste ? 'Verificando...' : 'Verificar na PagBank'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRevogar(pagamento.id)}
                    disabled={processandoEste}
                    className="rounded-md border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                  >
                    Revogar
                  </button>
                </span>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function CardPlano({ plano, planoRevenda, podeGerenciar, ehSuperAdmin, onAtivarManual, onCobrar, onGerarLink, onEnviarEmail, processando, resultadoPagamento }) {
  const expirado = plano.dataValidade && plano.dataValidade < new Date().toISOString().slice(0, 10);
  // null | 'proprio' (contador paga o custo, PIX ou cartão, escolhido na hora) | 'cliente'
  // (gera só a INTENÇÃO, sem método -- o cliente escolhe PIX/cartão na própria página dele,
  // ver LinkPagamentoCliente).
  const [modoCheckout, setModoCheckout] = useState(null);
  const linkPagamentoCliente = `${window.location.origin}/minha-assinatura`;

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
      <h3 className="text-base font-semibold text-gray-900">{plano.nome}</h3>
      {plano.descricao && <p className="mt-1 text-sm text-gray-500">{plano.descricao}</p>}
      <p className="mt-1 text-2xl font-bold text-gray-900">
        {plano.gratuito ? 'Grátis' : `${formatarMoeda(plano.preco)}/${plano.periodicidade === 'anual' ? 'ano' : 'mês'} (custo da Jota)`}
      </p>
      {planoRevenda && (
        <p className="mt-1 text-sm font-medium text-blue-700">Seu preço de venda: {formatarMoeda(planoRevenda.valorVenda)}</p>
      )}
      {plano.dataValidade && <p className="mt-1 text-xs text-gray-500">Válido até {formatarData(plano.dataValidade)}</p>}

      {podeGerenciar && !expirado && (
        <div className="mt-4 flex flex-wrap gap-2">
          {(ehSuperAdmin || plano.gratuito) && (
            <button
              onClick={() => onAtivarManual(plano, planoRevenda)}
              disabled={processando}
              className="rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Ativar sem cobrar
            </button>
          )}
          {!plano.gratuito && (
            <button
              onClick={() => setModoCheckout('proprio')}
              disabled={processando}
              className="rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Eu pago agora
            </button>
          )}
          {!plano.gratuito && (planoRevenda ? (
            <button
              onClick={() => setModoCheckout('cliente')}
              disabled={processando}
              className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              Cliente paga depois
            </button>
          ) : (
            <p className="text-xs text-gray-400">Cadastre seu preço de venda (Minhas Licenças) pra cobrar do cliente.</p>
          ))}
        </div>
      )}
      {expirado && <p className="mt-4 text-xs text-red-600">Plano expirado.</p>}

      {modoCheckout === 'proprio' && !resultadoPagamento && (
        <FormularioCheckoutPagbank
          enviando={processando}
          rotuloConfirmarPix="Gerar PIX e pagar"
          onCancelar={() => setModoCheckout(null)}
          onConfirmar={(dados) => onCobrar(plano, { ...dados, pagoPeloContador: true })}
        />
      )}
      {modoCheckout === 'proprio' && resultadoPagamento && (
        <FormularioCheckoutPagbank resultado={resultadoPagamento} onConfirmar={() => {}} onCancelar={() => {}} />
      )}

      {modoCheckout === 'cliente' && !resultadoPagamento && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onGerarLink(plano)}
            disabled={processando}
            className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {processando ? 'Gerando...' : 'Gerar link de pagamento'}
          </button>
          <button type="button" onClick={() => setModoCheckout(null)} className="rounded-md px-3 py-1.5 text-sm font-medium text-gray-600 hover:bg-gray-100">
            Cancelar
          </button>
        </div>
      )}
      {modoCheckout === 'cliente' && resultadoPagamento && (
        <LinkPagamentoCliente linkPagamento={linkPagamentoCliente} onEnviarEmail={(email) => onEnviarEmail(plano, email)} />
      )}
    </div>
  );
}

export default function ContabilAssinatura() {
  const { usuario } = useSelector((state) => state.autenticacao);
  const ehSuperAdmin = usuario?.papel === 'SUPER_ADMIN';
  const podeConfigurarPagbankPlataforma = ['SUPER_ADMIN', 'ADMIN_FINANCEIRO'].includes(usuario?.papel);
  const { empresaId, empresaAtiva, ehContador, precisaSelecionarEmpresa } = useEmpresaAtiva();
  const [contadorId, setContadorId] = useState(null);
  const [ehEscritorioProprio, setEhEscritorioProprio] = useState(false);
  const [assinatura, setAssinatura] = useState(null);
  const [planos, setPlanos] = useState([]);
  const [planosRevenda, setPlanosRevenda] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const [processandoPlanoId, setProcessandoPlanoId] = useState(null);
  const [bloqueando, setBloqueando] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [resultadosPix, setResultadosPix] = useState({}); // { [planoId]: { pixCode, pixQrUrl } }
  const [aba, setAba] = useState('plano'); // 'plano' | 'pagamentos'
  const [pagamentos, setPagamentos] = useState([]);
  const [processandoPagamentoId, setProcessandoPagamentoId] = useState(null);

  async function carregar() {
    setCarregando(true);
    try {
      const empresa = await obterEmpresa(empresaId);
      setContadorId(empresa.contadorId);

      // Empresa interna_contador (o próprio escritório) nunca tem assinatura de verdade --
      // sempre liberada direto, sem precisar "assinar" nada (ver migration
      // 20260912000002/empresa_interna_contador_padrao). Sem essa checagem a tela mostrava
      // o grid de planos como se o contador pudesse assinar o próprio escritório.
      if (empresa.tipo === 'interna_contador') {
        setEhEscritorioProprio(true);
        setErro(null);
        return;
      }
      setEhEscritorioProprio(false);

      const [dadosAssinatura, dadosPlanos, dadosPlanosRevenda, dadosPagamentos] = await Promise.all([
        obterAssinatura(empresa.contadorId, empresaId),
        listarPlanos(),
        listarPlanosRevendaCreditos(empresa.contadorId).catch(() => []),
        listarPagamentosAssinatura(empresa.contadorId, empresaId).catch(() => []),
      ]);
      setAssinatura(dadosAssinatura);
      setPlanos(dadosPlanos);
      setPlanosRevenda(dadosPlanosRevenda);
      setPagamentos(dadosPagamentos);
      setErro(null);
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message);
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    if (empresaId) carregar();
    else setCarregando(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresaId]);

  async function aoAtivarManual(plano, planoRevenda) {
    setProcessandoPlanoId(plano.id);
    setErro(null);
    try {
      await ativarAssinaturaManual(contadorId, empresaId, { planoId: plano.id, planoRevendaId: planoRevenda?.id ?? null });
      await carregar();
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message);
    } finally {
      setProcessandoPlanoId(null);
    }
  }

  async function aoCobrar(plano, dados) {
    setProcessandoPlanoId(plano.id);
    setErro(null);
    try {
      const resultado = await iniciarPagamentoAssinatura(contadorId, empresaId, { planoId: plano.id, ...dados });
      setResultadosPix((atual) => ({ ...atual, [plano.id]: { ...resultado, customerEmail: dados.customerEmail, pagoPeloContador: dados.pagoPeloContador } }));
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message);
    } finally {
      setProcessandoPlanoId(null);
    }
  }

  // "Cliente paga depois" -- só cria a intenção (sem método), o cliente escolhe PIX/cartão
  // na própria página dele depois (/minha-assinatura).
  async function aoGerarLinkCliente(plano) {
    setProcessandoPlanoId(plano.id);
    setErro(null);
    try {
      const resultado = await iniciarPagamentoAssinatura(contadorId, empresaId, { planoId: plano.id, pagoPeloContador: false });
      setResultadosPix((atual) => ({ ...atual, [plano.id]: resultado }));
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message);
    } finally {
      setProcessandoPlanoId(null);
    }
  }

  async function aoEnviarEmailCliente(plano, email) {
    const pagamentoId = resultadosPix[plano.id]?.pagamentoId;
    await enviarEmailLinkPagamentoAssinatura(contadorId, empresaId, pagamentoId, email);
  }

  async function aoBloquear() {
    if (!window.confirm('Bloquear o acesso desta empresa à plataforma inteira (não só SERPRO)? O saldo de créditos não é apagado -- você pode reativar depois.')) return;
    setBloqueando(true);
    try {
      await bloquearAssinatura(contadorId, empresaId);
      await carregar();
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message);
    } finally {
      setBloqueando(false);
    }
  }

  async function aoCancelar() {
    if (!window.confirm('Cancelar esta assinatura de vez? O vínculo com o plano é apagado (saldo de créditos permanece) -- pra voltar a ter acesso, a empresa precisa ser ativada/pagar de novo.')) return;
    setCancelando(true);
    try {
      await cancelarAssinatura(contadorId, empresaId);
      await carregar();
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message);
    } finally {
      setCancelando(false);
    }
  }

  async function aoVerificarPagamento(pagamentoId) {
    setProcessandoPagamentoId(pagamentoId);
    setErro(null);
    try {
      await verificarPagamentoAssinatura(contadorId, empresaId, pagamentoId);
      await carregar();
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message);
    } finally {
      setProcessandoPagamentoId(null);
    }
  }

  async function aoRevogarPagamento(pagamentoId) {
    if (!window.confirm('Revogar este pagamento pendente? Libera pra gerar um novo.')) return;
    setProcessandoPagamentoId(pagamentoId);
    setErro(null);
    try {
      await revogarPagamentoAssinatura(contadorId, empresaId, pagamentoId);
      await carregar();
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message);
    } finally {
      setProcessandoPagamentoId(null);
    }
  }

  const planoAtual = assinatura ? planos.find((p) => p.id === assinatura.planoId) : null;
  const statusInfo = assinatura ? STATUS_ASSINATURA[assinatura.status] : null;
  const planoRevendaPorPlano = (planoId) => planosRevenda.find((pr) => pr.planoId === planoId && pr.ativo);

  return (
    <LayoutPrincipal>
      <div className="mx-auto max-w-4xl">
        <h1 className="mb-6 text-xl font-semibold text-gray-900">
          Assinatura de Créditos{empresaAtiva?.razaoSocial ? ` — ${empresaAtiva.razaoSocial}` : ''}
        </h1>

        {erro && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md bg-red-50 p-3 text-sm text-red-700">
            <span>{erro}</span>
            {erro.includes('Conta PagBank da plataforma não configurada') && podeConfigurarPagbankPlataforma && (
              <Link to="/configuracoes" className="shrink-0 rounded-md border border-red-300 px-3 py-1 text-xs font-medium hover:bg-red-100">
                Configurar agora
              </Link>
            )}
          </div>
        )}

        {precisaSelecionarEmpresa || !empresaId ? (
          <p className="rounded-lg bg-white p-6 text-sm text-gray-500 shadow">
            Selecione uma empresa no topo da tela pra ver a assinatura dela.
          </p>
        ) : carregando ? (
          <p className="text-sm text-gray-500">Carregando...</p>
        ) : ehEscritorioProprio ? (
          <p className="rounded-lg bg-white p-6 text-sm text-gray-500 shadow">
            Esta é a empresa do seu próprio escritório -- ela não assina plano de créditos SERPRO, sempre fica liberada.
            Assinatura se aplica só às empresas-cliente da sua carteira.
          </p>
        ) : (
          <>
            {/* flex-wrap -- duas abas curtas não quebram em nenhuma largura, mas segue o
                padrão de qualquer row de botões do projeto (ver feedback_mobile_forms_pattern). */}
            <div className="mb-6 flex flex-wrap gap-2 border-b border-gray-200">
              <button
                type="button"
                onClick={() => setAba('plano')}
                className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${
                  aba === 'plano' ? 'border-blue-600 text-blue-700' : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                Plano
              </button>
              <button
                type="button"
                onClick={() => setAba('pagamentos')}
                className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${
                  aba === 'pagamentos' ? 'border-blue-600 text-blue-700' : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                Pagamentos{pagamentos.length > 0 ? ` (${pagamentos.length})` : ''}
              </button>
            </div>

            {aba === 'plano' ? (
              <>
                {assinatura && (
                  <div className="mb-8 rounded-lg bg-white p-6 shadow">
                    <div className="mb-4 flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-gray-900">Plano atual</h2>
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${statusInfo.cor}`}>
                        {statusInfo.icone} {statusInfo.rotulo}
                      </span>
                    </div>
                    <p className="text-lg font-semibold text-gray-900">{planoAtual?.nome ?? 'Plano'}</p>

                    {ehContador && assinatura.status !== 'cancelada' && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {assinatura.status === 'ativa' && (
                          <button
                            onClick={aoBloquear}
                            disabled={bloqueando}
                            className="rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            {bloqueando ? 'Bloqueando...' : 'Bloquear acesso'}
                          </button>
                        )}
                        <button
                          onClick={aoCancelar}
                          disabled={cancelando}
                          className="rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                        >
                          {cancelando ? 'Cancelando...' : 'Cancelar assinatura'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <p className="mb-4 text-sm text-gray-600">
                    {assinatura ? 'Trocar ou renovar o plano:' : 'Nenhuma assinatura ainda -- escolha um plano pra ativar:'}
                  </p>
                  {planos.length === 0 ? (
                    <p className="text-sm text-gray-500">Nenhum plano disponível no momento.</p>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {planos.map((plano) => (
                        <CardPlano
                          key={plano.id}
                          plano={plano}
                          planoRevenda={planoRevendaPorPlano(plano.id)}
                          podeGerenciar={ehContador}
                          ehSuperAdmin={ehSuperAdmin}
                          onAtivarManual={aoAtivarManual}
                          onCobrar={aoCobrar}
                          onGerarLink={aoGerarLinkCliente}
                          onEnviarEmail={aoEnviarEmailCliente}
                          processando={processandoPlanoId === plano.id}
                          resultadoPagamento={resultadosPix[plano.id]}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <ListaPagamentos
                pagamentos={pagamentos}
                processandoPagamentoId={processandoPagamentoId}
                onVerificar={aoVerificarPagamento}
                onRevogar={aoRevogarPagamento}
              />
            )}
          </>
        )}
      </div>
    </LayoutPrincipal>
  );
}
