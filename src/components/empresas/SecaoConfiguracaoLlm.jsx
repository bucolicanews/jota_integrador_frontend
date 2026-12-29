import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { ArrowDown, ArrowUp, Loader2 } from 'lucide-react';
import PasswordToggleButton from '../../componentes/ui/PasswordToggleButton';
import {
  atualizarProvedorLlm,
  criarProvedorLlm,
  listarProvedoresLlm,
  removerProvedorLlm,
  reordenarProvedoresLlm,
  testarChaveProvedorLlm,
} from '../../servicos/agenteComprovantes';

const PROVEDORES = [
  { valor: 'anthropic', rotulo: 'Anthropic (Claude)' },
  { valor: 'openai', rotulo: 'OpenAI (GPT)' },
  { valor: 'grok', rotulo: 'xAI (Grok)' },
  { valor: 'gemini', rotulo: 'Google (Gemini)' },
];

const ROTULO_PROVEDOR = Object.fromEntries(PROVEDORES.map((p) => [p.valor, p.rotulo]));

export default function SecaoConfiguracaoLlm({ empresaId }) {
  const [provedores, setProvedores] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const [adicionando, setAdicionando] = useState(false);

  async function carregar() {
    setCarregando(true);
    try {
      setProvedores(await listarProvedoresLlm(empresaId));
      setErro(null);
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message);
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresaId]);

  async function moverProvedor(indice, direcao) {
    const alvo = indice + direcao;
    if (alvo < 0 || alvo >= provedores.length) return;
    const atual = provedores[indice];
    const vizinho = provedores[alvo];
    try {
      await reordenarProvedoresLlm(empresaId, [
        { id: atual.id, ordem: vizinho.ordem },
        { id: vizinho.id, ordem: atual.ordem },
      ]);
      await carregar();
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message);
    }
  }

  async function aoCriar(dados) {
    try {
      await criarProvedorLlm(empresaId, dados);
      setAdicionando(false);
      await carregar();
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message ?? 'Não foi possível criar o provedor');
    }
  }

  async function aoAtualizar(id, dados) {
    try {
      await atualizarProvedorLlm(empresaId, id, dados);
      await carregar();
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message ?? 'Não foi possível salvar o provedor');
    }
  }

  async function aoRemover(id) {
    try {
      await removerProvedorLlm(empresaId, id);
      await carregar();
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message);
    }
  }

  if (carregando) return <p className="text-sm text-gray-500">Carregando...</p>;

  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-500">
        Provedores de LLM usados pra ler os comprovantes, em ordem de tentativa -- o primeiro da fila é tentado primeiro; se vier com confiança
        baixa ou falhar, o próximo é tentado. Coloque o mais barato/fraco primeiro e o mais caro/forte por último.
      </p>

      {erro && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{erro}</p>}

      {provedores.length === 0 && !adicionando && <p className="text-sm text-gray-400">Nenhum provedor configurado ainda.</p>}

      {provedores.map((provedor, indice) => (
        <LinhaProvedorLlm
          key={provedor.id}
          empresaId={empresaId}
          provedor={provedor}
          posicao={indice + 1}
          podeSubir={indice > 0}
          podeDescer={indice < provedores.length - 1}
          aoMoverCima={() => moverProvedor(indice, -1)}
          aoMoverBaixo={() => moverProvedor(indice, 1)}
          aoSalvar={(dados) => aoAtualizar(provedor.id, dados)}
          aoRemover={() => aoRemover(provedor.id)}
        />
      ))}

      {adicionando ? (
        <LinhaProvedorLlm novo empresaId={empresaId} aoSalvar={aoCriar} aoCancelar={() => setAdicionando(false)} />
      ) : (
        <button
          type="button"
          onClick={() => setAdicionando(true)}
          className="rounded-md border border-dashed border-gray-300 px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
        >
          + Adicionar provedor
        </button>
      )}
    </div>
  );
}

function LinhaProvedorLlm({ empresaId, provedor, posicao, podeSubir, podeDescer, aoMoverCima, aoMoverBaixo, aoSalvar, aoRemover, novo, aoCancelar }) {
  const [editando, setEditando] = useState(Boolean(novo));
  const [chaveVisivel, setChaveVisivel] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [testando, setTestando] = useState(false);
  const [erroTeste, setErroTeste] = useState(null);
  // null = chave ainda não validada nesta sessão de edição -- modelo exige teste antes de trocar
  // (mas é opcional, sempre dá pra deixar em branco e usar o default do provedor).
  const [modelosDisponiveis, setModelosDisponiveis] = useState(null);
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { dirtyFields },
  } = useForm({
    defaultValues: {
      provedorLlm: provedor?.provedorLlm ?? 'anthropic',
      modelo: provedor?.modelo ?? '',
      chaveApi: provedor?.chaveApi ?? '',
      ativo: provedor?.ativo ?? true,
    },
  });
  const provedorLlm = watch('provedorLlm');
  const chaveApi = watch('chaveApi');
  const modeloAtual = watch('modelo');

  useEffect(() => {
    setModelosDisponiveis(null);
  }, [provedorLlm, chaveApi]);

  function cancelar() {
    if (novo) {
      aoCancelar();
      return;
    }
    setEditando(false);
    setModelosDisponiveis(null);
    reset();
  }

  async function testarChave() {
    setTestando(true);
    setErroTeste(null);
    try {
      const { modelos } = await testarChaveProvedorLlm(empresaId, { provedorLlm, chaveApi });
      setModelosDisponiveis(modelos);
      if (modeloAtual && !modelos.includes(modeloAtual)) setValue('modelo', '', { shouldDirty: true });
    } catch (erroRequisicao) {
      setModelosDisponiveis(null);
      setErroTeste(erroRequisicao.message ?? 'Não foi possível validar essa chave');
    } finally {
      setTestando(false);
    }
  }

  // Edição sem trocar a chave mantém o modelo já salvo sem exigir reteste.
  const opcoesModelo = modelosDisponiveis ?? (!dirtyFields.chaveApi && provedor?.modelo ? [provedor.modelo] : []);

  async function submeter(dados) {
    setSalvando(true);
    try {
      if (novo) {
        await aoSalvar({ provedorLlm: dados.provedorLlm, modelo: dados.modelo || null, chaveApi: dados.chaveApi });
      } else {
        await aoSalvar({
          provedorLlm: dados.provedorLlm,
          modelo: dados.modelo || null,
          ...(dirtyFields.chaveApi && dados.chaveApi ? { chaveApi: dados.chaveApi } : {}),
          ativo: dados.ativo,
        });
        setEditando(false);
      }
    } finally {
      setSalvando(false);
    }
  }

  if (!editando && provedor) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-gray-200 p-3">
        <div className="flex items-center gap-3">
          <div className="flex flex-col">
            <button type="button" onClick={aoMoverCima} disabled={!podeSubir} className="text-gray-400 hover:text-gray-700 disabled:opacity-25">
              <ArrowUp className="h-4 w-4" />
            </button>
            <button type="button" onClick={aoMoverBaixo} disabled={!podeDescer} className="text-gray-400 hover:text-gray-700 disabled:opacity-25">
              <ArrowDown className="h-4 w-4" />
            </button>
          </div>
          <div>
            <p className="text-sm font-medium text-gray-900">
              #{posicao} -- {ROTULO_PROVEDOR[provedor.provedorLlm]}
              {provedor.modelo && <span className="text-gray-500"> ({provedor.modelo})</span>}
            </p>
            <p className="text-xs text-gray-500">{provedor.ativo ? 'Ativo na cadeia' : 'Desativado -- pulado na extração'}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setEditando(true)} className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
            Editar
          </button>
          <button type="button" onClick={aoRemover} className="rounded-md border border-red-300 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50">
            Remover
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(submeter)} className="space-y-2 rounded-md border border-blue-200 bg-blue-50/30 p-3">
      <div className="flex flex-wrap gap-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-700">Provedor</label>
          <select {...register('provedorLlm')} className="rounded-md border border-gray-300 px-3 py-2 text-sm">
            {PROVEDORES.map((p) => (
              <option key={p.valor} value={p.valor}>
                {p.rotulo}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-700">Chave de API</label>
          <div className="flex gap-1">
            <div className="relative">
              <input
                type={chaveVisivel ? 'text' : 'password'}
                autoComplete="off"
                {...register('chaveApi')}
                className="rounded-md border border-gray-300 px-3 py-2 pr-10 text-sm"
              />
              <PasswordToggleButton visible={chaveVisivel} onToggle={() => setChaveVisivel((v) => !v)} />
            </div>
            <button
              type="button"
              onClick={testarChave}
              disabled={testando || !chaveApi}
              className="flex items-center gap-1 rounded-md border border-gray-300 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              {testando && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Testar chave
            </button>
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-700">Modelo (opcional)</label>
          <select {...register('modelo')} className="rounded-md border border-gray-300 px-3 py-2 text-sm">
            <option value="">-- padrão do provedor --</option>
            {opcoesModelo.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
      </div>

      {erroTeste && <p className="text-xs text-red-700">{erroTeste}</p>}

      {!novo && (
        <label className="flex items-center gap-2 text-xs text-gray-700">
          <input type="checkbox" {...register('ativo')} className="h-4 w-4 rounded border-gray-300" />
          Ativo na cadeia
        </label>
      )}

      <div className="flex gap-2 pt-1">
        <button type="submit" disabled={salvando} className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50">
          {salvando ? 'Salvando...' : 'Salvar'}
        </button>
        <button type="button" onClick={cancelar} className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
          Cancelar
        </button>
      </div>
    </form>
  );
}
