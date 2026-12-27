import { useEffect, useRef, useState } from 'react';
import { Inbox } from 'lucide-react';
import LayoutPrincipal from '../../components/layout/LayoutPrincipal';
import { useEmpresaAtiva } from '../../hooks/useEmpresaAtiva';
import { listarPlanoContas } from '../../servicos/planoContas';
import {
  confirmarComprovante,
  enviarComprovante,
  listarComprovantes,
  rejeitarComprovante,
  reclassificarComprovante,
} from '../../servicos/agenteComprovantes';

const ABAS = [
  { id: 'pendentes', rotulo: 'Pendentes', statusIncluidos: ['aguardando_confirmacao', 'erro'] },
  { id: 'importadas', rotulo: 'Importadas', statusIncluidos: ['confirmado'] },
  { id: 'rejeitadas', rotulo: 'Rejeitadas', statusIncluidos: ['rejeitado'] },
];

function formatarData(iso) {
  if (!iso) return '—';
  return new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR');
}

function formatarValor(valor) {
  if (valor == null) return '—';
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function ComprovantesPendentes() {
  const { empresaId } = useEmpresaAtiva();
  const [abaAtiva, setAbaAtiva] = useState('pendentes');
  const [comprovantes, setComprovantes] = useState([]);
  const [contasDespesa, setContasDespesa] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [busca, setBusca] = useState('');
  const [erro, setErro] = useState(null);
  const [expandidoId, setExpandidoId] = useState(null);
  const inputArquivoRef = useRef(null);

  async function carregar() {
    setCarregando(true);
    try {
      const [listaComprovantes, listaContas] = await Promise.all([
        listarComprovantes(empresaId),
        listarPlanoContas(empresaId).then((contas) => contas.filter((c) => !c.sintetica && c.grupo === 'despesa' && c.ativa !== false)),
      ]);
      setComprovantes(listaComprovantes);
      setContasDespesa(listaContas);
      setErro(null);
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message);
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    if (!empresaId) return;
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresaId]);

  async function aoEnviarArquivo(evento) {
    const arquivo = evento.target.files?.[0];
    if (!arquivo) return;
    setEnviando(true);
    setErro(null);
    try {
      await enviarComprovante(empresaId, arquivo);
      setAbaAtiva('pendentes');
      await carregar();
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message ?? 'Não foi possível enviar o comprovante');
    } finally {
      setEnviando(false);
      if (inputArquivoRef.current) inputArquivoRef.current.value = '';
    }
  }

  async function aoConfirmar(id) {
    try {
      await confirmarComprovante(empresaId, id);
      await carregar();
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message);
    }
  }

  async function aoRejeitar(id) {
    try {
      await rejeitarComprovante(empresaId, id);
      await carregar();
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message);
    }
  }

  async function aoReclassificar(id, contaDebitoId, salvarMapeamento) {
    try {
      await reclassificarComprovante(empresaId, id, { contaDebitoId, salvarMapeamento });
      await carregar();
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message);
    }
  }

  if (!empresaId) return null;

  const abaInfo = ABAS.find((a) => a.id === abaAtiva);
  const buscaNormalizada = busca.trim().toLowerCase();
  const listaDaAba = comprovantes
    .filter((c) => abaInfo.statusIncluidos.includes(c.status))
    .filter(
      (c) =>
        !buscaNormalizada ||
        c.categoriaSugerida?.toLowerCase().includes(buscaNormalizada) ||
        c.descricaoSugerida?.toLowerCase().includes(buscaNormalizada),
    );

  return (
    <LayoutPrincipal>
      <div className="mx-auto max-w-4xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center text-xl font-semibold text-gray-900">
            <Inbox className="mr-2 h-5 w-5" /> Comprovantes
          </h1>
          <label className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
            {enviando ? 'Enviando...' : 'Enviar comprovante'}
            <input ref={inputArquivoRef} type="file" accept="application/pdf,image/*" onChange={aoEnviarArquivo} disabled={enviando} className="hidden" />
          </label>
        </div>

        {erro && <p className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-700">{erro}</p>}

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

        <input
          type="text"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por categoria ou descrição..."
          className="mb-4 w-full max-w-sm rounded-md border border-gray-300 px-3 py-2 text-sm"
        />

        {carregando ? (
          <p className="text-sm text-gray-500">Carregando...</p>
        ) : listaDaAba.length === 0 ? (
          <p className="rounded-lg bg-white p-6 text-center text-sm text-gray-400 shadow">Nenhum comprovante nessa aba.</p>
        ) : (
          <div className="space-y-3">
            {listaDaAba.map((comprovante) => (
              <LinhaComprovante
                key={comprovante.id}
                comprovante={comprovante}
                contasDespesa={contasDespesa}
                expandido={expandidoId === comprovante.id}
                aoExpandir={() => setExpandidoId(expandidoId === comprovante.id ? null : comprovante.id)}
                aoConfirmar={() => aoConfirmar(comprovante.id)}
                aoRejeitar={() => aoRejeitar(comprovante.id)}
                aoReclassificar={(contaId, salvar) => aoReclassificar(comprovante.id, contaId, salvar)}
              />
            ))}
          </div>
        )}
      </div>
    </LayoutPrincipal>
  );
}

function LinhaComprovante({ comprovante, contasDespesa, expandido, aoExpandir, aoConfirmar, aoRejeitar, aoReclassificar }) {
  const [contaEscolhida, setContaEscolhida] = useState(comprovante.contaDebitoId ?? '');
  const [salvarMapeamento, setSalvarMapeamento] = useState(true);
  const semMapeamento = comprovante.status === 'aguardando_confirmacao' && !comprovante.categoriaMapeada;

  return (
    <div className="rounded-lg bg-white p-4 shadow">
      <button type="button" onClick={aoExpandir} className="flex w-full items-center justify-between text-left">
        <div>
          <p className="text-sm font-semibold text-gray-900">
            {formatarValor(comprovante.valorExtraido)} -- {comprovante.categoriaSugerida ?? 'sem categoria'}
          </p>
          <p className="text-xs text-gray-500">
            {formatarData(comprovante.dataExtraida)} -- {comprovante.descricaoSugerida ?? comprovante.erroMensagem ?? ''}
          </p>
        </div>
        {semMapeamento && (
          <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">⚠️ sem mapeamento</span>
        )}
      </button>

      {expandido && (
        <div className="mt-4 space-y-3 border-t border-gray-100 pt-4 text-sm">
          <dl className="grid grid-cols-2 gap-3">
            <div>
              <dt className="text-gray-500">Confiança da extração</dt>
              <dd className="font-medium text-gray-900">{comprovante.confiancaExtracao != null ? `${Math.round(comprovante.confiancaExtracao * 100)}%` : '—'}</dd>
            </div>
            <div>
              <dt className="text-gray-500">Canal</dt>
              <dd className="font-medium text-gray-900">{comprovante.canal === 'telegram' ? 'Telegram' : 'Upload'}</dd>
            </div>
          </dl>

          {comprovante.status === 'erro' && <p className="rounded-md bg-red-50 p-3 text-xs text-red-700">{comprovante.erroMensagem}</p>}

          {comprovante.status === 'aguardando_confirmacao' && (
            <>
              {semMapeamento && (
                <div className="rounded-md bg-amber-50 p-3">
                  <label className="mb-1 block text-xs font-medium text-amber-800">Categoria sem conta mapeada -- escolha a conta de despesa</label>
                  <select
                    value={contaEscolhida}
                    onChange={(e) => setContaEscolhida(e.target.value)}
                    className="w-full max-w-xs rounded-md border border-gray-300 px-3 py-2 text-sm"
                  >
                    <option value="">Selecione...</option>
                    {contasDespesa.map((conta) => (
                      <option key={conta.id} value={conta.id}>
                        {conta.codigo} -- {conta.nome}
                      </option>
                    ))}
                  </select>
                  <label className="mt-2 flex items-center gap-2 text-xs text-amber-800">
                    <input type="checkbox" checked={salvarMapeamento} onChange={(e) => setSalvarMapeamento(e.target.checked)} className="h-4 w-4 rounded border-gray-300" />
                    Salvar esse mapeamento pra próxima vez
                  </label>
                  <button
                    type="button"
                    onClick={() => contaEscolhida && aoReclassificar(contaEscolhida, salvarMapeamento)}
                    disabled={!contaEscolhida}
                    className="mt-2 rounded-md border border-amber-300 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                  >
                    Aplicar conta
                  </button>
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={aoConfirmar}
                  disabled={semMapeamento && !comprovante.contaDebitoId}
                  className="rounded-md bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50"
                >
                  Confirmar
                </button>
                <button type="button" onClick={aoRejeitar} className="rounded-md border border-red-300 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50">
                  Rejeitar
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
