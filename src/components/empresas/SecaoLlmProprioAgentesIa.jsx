import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Loader2 } from 'lucide-react';
import PasswordToggleButton from '../../componentes/ui/PasswordToggleButton';
import { listarLlmProprio, criarLlmProprio, atualizarLlmProprio, removerLlmProprio, testarChaveLlmProprio } from '../../servicos/agentesIaLlmEmpresa';

const PROVEDORES = [
  { valor: 'anthropic', rotulo: 'Anthropic (Claude)' },
  { valor: 'openai', rotulo: 'OpenAI (GPT)' },
  { valor: 'grok', rotulo: 'xAI (Grok)' },
  { valor: 'gemini', rotulo: 'Google (Gemini)' },
];
const ROTULO_PROVEDOR = Object.fromEntries(PROVEDORES.map((p) => [p.valor, p.rotulo]));

/**
 * BYOK (traga sua própria chave) pros agentes de IA -- mesma mecânica/UX de
 * SecaoConfiguracaoLlm (agente-comprovantes), mas: (1) endpoint próprio
 * (agentes_ia_configuracoes_llm_empresa, nunca o mesmo registro do comprovantes); (2)
 * ter 1+ entrada ativa aqui faz a empresa NUNCA mais pagar crédito da plataforma pelos
 * agentes de IA (AgenteCadeiaLlmService tenta isso antes da cadeia global, sempre).
 */
export default function SecaoLlmProprioAgentesIa({ empresaId }) {
  const [provedores, setProvedores] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const [adicionando, setAdicionando] = useState(false);

  async function carregar() {
    setCarregando(true);
    try {
      setProvedores(await listarLlmProprio(empresaId));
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

  async function aoCriar(dados) {
    try {
      await criarLlmProprio(empresaId, { ...dados, ordem: provedores.length + 1 });
      setAdicionando(false);
      await carregar();
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message ?? 'Não foi possível criar o provedor');
    }
  }

  async function aoAtualizar(id, dados) {
    try {
      await atualizarLlmProprio(empresaId, id, dados);
      await carregar();
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message ?? 'Não foi possível salvar o provedor');
    }
  }

  async function aoRemover(id) {
    if (!window.confirm('Remover esta chave? Sem nenhuma ativa, os agentes de IA voltam a usar a cadeia global (passa a cobrar crédito).')) return;
    try {
      await removerLlmProprio(empresaId, id);
      await carregar();
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message);
    }
  }

  if (carregando) return <p className="text-sm text-gray-500">Carregando...</p>;

  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-500">
        Configure sua própria chave de LLM pros agentes de IA -- enquanto tiver uma chave ativa aqui, a execução usa
        ela direto e nunca cobra crédito da plataforma. Sem nenhuma chave ativa, os agentes usam a cadeia global da
        Jota e passam a cobrar crédito por token usado.
      </p>

      {erro && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{erro}</p>}

      {provedores.length === 0 && !adicionando && <p className="text-sm text-gray-400">Nenhuma chave própria configurada -- usando a cadeia global (cobra crédito).</p>}

      {provedores.map((provedor) => (
        <LinhaProvedorProprio
          key={provedor.id}
          empresaId={empresaId}
          provedor={provedor}
          aoSalvar={(dados) => aoAtualizar(provedor.id, dados)}
          aoRemover={() => aoRemover(provedor.id)}
        />
      ))}

      {adicionando ? (
        <LinhaProvedorProprio novo empresaId={empresaId} aoSalvar={aoCriar} aoCancelar={() => setAdicionando(false)} />
      ) : (
        <button
          type="button"
          onClick={() => setAdicionando(true)}
          className="rounded-md border border-dashed border-gray-300 px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
        >
          + Adicionar minha chave
        </button>
      )}
    </div>
  );
}

function LinhaProvedorProprio({ empresaId, provedor, aoSalvar, aoRemover, novo, aoCancelar }) {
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
      const { modelos } = await testarChaveLlmProprio(empresaId, { provedorLlm, chaveApi });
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
        <div>
          <p className="text-sm font-medium text-gray-900">
            {ROTULO_PROVEDOR[provedor.provedorLlm]}
            {provedor.modelo && <span className="text-gray-500"> ({provedor.modelo})</span>}
          </p>
          <p className="text-xs text-gray-500">{provedor.ativo ? 'Ativa -- nunca cobra crédito da plataforma' : 'Desativada -- pulada na execução'}</p>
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
          Ativa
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
