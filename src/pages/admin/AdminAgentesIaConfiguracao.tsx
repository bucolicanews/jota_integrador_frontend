import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useForm } from 'react-hook-form';
import { ArrowDown, ArrowUp, Loader2, Settings2 } from 'lucide-react';
import LayoutPrincipal from '../../components/layout/LayoutPrincipal';
import PasswordToggleButton from '../../componentes/ui/PasswordToggleButton';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  listarLlmGlobal,
  criarLlmGlobal,
  atualizarLlmGlobal,
  removerLlmGlobal,
  testarChaveLlmGlobal,
  listarPrecosTokens,
  definirPrecoToken,
  removerPrecoToken,
} from '../../servicos/agentesIaLlm';
import { showError, showSuccess } from '../../utils/toast';

const PROVEDORES = [
  { valor: 'anthropic', rotulo: 'Anthropic (Claude)' },
  { valor: 'openai', rotulo: 'OpenAI (GPT)' },
  { valor: 'grok', rotulo: 'xAI (Grok)' },
  { valor: 'gemini', rotulo: 'Google (Gemini)' },
];
const ROTULO_PROVEDOR = Object.fromEntries(PROVEDORES.map((p) => [p.valor, p.rotulo]));

/**
 * Cadeia GLOBAL de LLM -- chave da Jota, cobra crédito por token de quem usar (empresa sem
 * BYOK configurado). Mesma mecânica/UX de SecaoConfiguracaoLlm (agente-comprovantes), mas
 * sem empresaId e com modelo OBRIGATÓRIO (backend precisa achar o preço em
 * agentes_ia_precos_tokens antes de debitar -- nunca debita "no escuro").
 */
function SecaoCadeiaGlobal() {
  const [provedores, setProvedores] = useState<any[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [adicionando, setAdicionando] = useState(false);

  function carregar() {
    setCarregando(true);
    listarLlmGlobal()
      .then(setProvedores)
      .catch((e) => showError(e.message))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, []);

  async function moverProvedor(indice: number, direcao: number) {
    const alvo = indice + direcao;
    if (alvo < 0 || alvo >= provedores.length) return;
    const atual = provedores[indice];
    const vizinho = provedores[alvo];
    try {
      await atualizarLlmGlobal(atual.id, { ordem: vizinho.ordem });
      await atualizarLlmGlobal(vizinho.id, { ordem: atual.ordem });
      carregar();
    } catch (e: any) {
      showError(e.message);
    }
  }

  async function aoCriar(dados: any) {
    try {
      await criarLlmGlobal(dados);
      setAdicionando(false);
      showSuccess('Provedor adicionado à cadeia global.');
      carregar();
    } catch (e: any) {
      showError(e.message ?? 'Não foi possível criar o provedor');
    }
  }

  async function aoAtualizar(id: string, dados: any) {
    try {
      await atualizarLlmGlobal(id, dados);
      showSuccess('Provedor atualizado.');
      carregar();
    } catch (e: any) {
      showError(e.message ?? 'Não foi possível salvar o provedor');
    }
  }

  async function aoRemover(id: string) {
    if (!window.confirm('Remover este provedor da cadeia global? Empresas sem BYOK vão pular direto pro próximo.')) return;
    try {
      await removerLlmGlobal(id);
      carregar();
    } catch (e: any) {
      showError(e.message);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cadeia global de LLM (chave da plataforma)</CardTitle>
        <p className="text-xs text-muted-foreground">
          Provedores usados pelos agentes de IA quando a empresa não configurou chave própria -- o primeiro da fila é
          tentado primeiro; se falhar, o próximo é tentado. Coloque o mais barato/fraco primeiro e o mais caro/forte
          por último. Cobra crédito da empresa por token real usado (ver preços abaixo) -- empresa com BYOK próprio
          nunca passa por aqui.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        {carregando ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : (
          <>
            {provedores.length === 0 && !adicionando && <p className="text-sm text-muted-foreground">Nenhum provedor configurado ainda.</p>}

            {provedores.map((provedor, indice) => (
              <LinhaProvedorGlobal
                key={provedor.id}
                provedor={provedor}
                posicao={indice + 1}
                podeSubir={indice > 0}
                podeDescer={indice < provedores.length - 1}
                aoMoverCima={() => moverProvedor(indice, -1)}
                aoMoverBaixo={() => moverProvedor(indice, 1)}
                aoSalvar={(dados: any) => aoAtualizar(provedor.id, dados)}
                aoRemover={() => aoRemover(provedor.id)}
              />
            ))}

            {adicionando ? (
              <LinhaProvedorGlobal novo proximaOrdem={provedores.length + 1} aoSalvar={aoCriar} aoCancelar={() => setAdicionando(false)} />
            ) : (
              <button
                type="button"
                onClick={() => setAdicionando(true)}
                className="rounded-md border border-dashed px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted"
              >
                + Adicionar provedor
              </button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function LinhaProvedorGlobal({ provedor, posicao, podeSubir, podeDescer, aoMoverCima, aoMoverBaixo, aoSalvar, aoRemover, novo, aoCancelar, proximaOrdem }: any) {
  const [editando, setEditando] = useState(Boolean(novo));
  const [chaveVisivel, setChaveVisivel] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [testando, setTestando] = useState(false);
  // null = chave ainda não validada nesta sessão de edição -- obrigatório testar antes de poder trocar o modelo.
  const [modelosDisponiveis, setModelosDisponiveis] = useState<string[] | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { dirtyFields, errors },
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

  // Provedor ou chave trocou depois do último teste -- lista de modelos anterior não vale mais pra essa combinação.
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
    try {
      const { modelos } = await testarChaveLlmGlobal({ provedorLlm, chaveApi });
      setModelosDisponiveis(modelos);
      if (!modelos.includes(modeloAtual)) setValue('modelo', modelos[0] ?? '', { shouldDirty: true });
      showSuccess(`Chave válida -- ${modelos.length} modelo(s) encontrado(s).`);
    } catch (e: any) {
      setModelosDisponiveis(null);
      showError(e.message ?? 'Não foi possível validar essa chave');
    } finally {
      setTestando(false);
    }
  }

  // Edição sem trocar a chave (campo não fica "dirty") mantém o modelo já salvo sem exigir reteste.
  const opcoesModelo = modelosDisponiveis ?? (!dirtyFields.chaveApi && provedor?.modelo ? [provedor.modelo] : []);
  const precisaTestar = opcoesModelo.length === 0;

  async function submeter(dados: any) {
    setSalvando(true);
    try {
      if (novo) {
        await aoSalvar({ provedorLlm: dados.provedorLlm, modelo: dados.modelo, chaveApi: dados.chaveApi, ordem: proximaOrdem });
      } else {
        await aoSalvar({
          provedorLlm: dados.provedorLlm,
          modelo: dados.modelo,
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
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
        <div className="flex items-center gap-3">
          <div className="flex flex-col">
            <button type="button" onClick={aoMoverCima} disabled={!podeSubir} className="text-muted-foreground hover:text-foreground disabled:opacity-25">
              <ArrowUp className="h-4 w-4" />
            </button>
            <button type="button" onClick={aoMoverBaixo} disabled={!podeDescer} className="text-muted-foreground hover:text-foreground disabled:opacity-25">
              <ArrowDown className="h-4 w-4" />
            </button>
          </div>
          <div>
            <p className="text-sm font-medium">
              #{posicao} -- {ROTULO_PROVEDOR[provedor.provedorLlm]}
              {provedor.modelo && <span className="text-muted-foreground"> ({provedor.modelo})</span>}
            </p>
            <p className="text-xs text-muted-foreground">{provedor.ativo ? 'Ativo na cadeia' : 'Desativado -- pulado na execução'}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setEditando(true)}>
            Editar
          </Button>
          <Button size="sm" variant="outline" className="border-destructive text-destructive hover:bg-destructive/10" onClick={aoRemover}>
            Remover
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(submeter)} className="space-y-2 rounded-md border border-primary/30 bg-primary/5 p-3">
      <div className="flex flex-wrap gap-2">
        <div>
          <label className="mb-1 block text-xs font-medium">Provedor</label>
          <select {...register('provedorLlm')} className="rounded-md border px-3 py-2 text-sm">
            {PROVEDORES.map((p) => (
              <option key={p.valor} value={p.valor}>
                {p.rotulo}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium">Chave de API</label>
          <div className="flex gap-1">
            <div className="relative">
              <input
                type={chaveVisivel ? 'text' : 'password'}
                autoComplete="off"
                {...register('chaveApi', { required: novo })}
                className="rounded-md border px-3 py-2 pr-10 text-sm"
              />
              <PasswordToggleButton visible={chaveVisivel} onToggle={() => setChaveVisivel((v) => !v)} />
            </div>
            <Button type="button" size="sm" variant="outline" onClick={testarChave} disabled={testando || !chaveApi}>
              {testando && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />}
              Testar chave
            </Button>
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium">Modelo *</label>
          <select
            {...register('modelo', { required: true })}
            disabled={precisaTestar}
            className="rounded-md border px-3 py-2 text-sm disabled:bg-muted disabled:text-muted-foreground"
          >
            {opcoesModelo.length === 0 && <option value="">-- teste a chave pra listar os modelos --</option>}
            {opcoesModelo.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          {errors.modelo && <p className="text-xs text-destructive">Obrigatório -- teste a chave pra escolher um modelo real</p>}
        </div>
      </div>

      {!novo && (
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" {...register('ativo')} className="h-4 w-4 rounded border" />
          Ativo na cadeia
        </label>
      )}

      <div className="flex gap-2 pt-1">
        <Button type="submit" size="sm" disabled={salvando || precisaTestar}>
          {salvando ? 'Salvando...' : 'Salvar'}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={cancelar}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

/** Preço em crédito por 1.000 tokens, por provedor+modelo -- só vale pra cadeia global (BYOK nunca passa por aqui). Entrada da cadeia global sem preço cadastrado é pulada na execução. */
function SecaoPrecosTokens() {
  const [precos, setPrecos] = useState<any[]>([]);
  const [carregando, setCarregando] = useState(true);
  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting, errors },
  } = useForm({ defaultValues: { provedorLlm: 'anthropic', modelo: '', creditosPor1kTokensEntrada: 0, creditosPor1kTokensSaida: 0 } });

  function carregar() {
    setCarregando(true);
    listarPrecosTokens()
      .then(setPrecos)
      .catch((e) => showError(e.message))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, []);

  async function aoSalvar(dados: any) {
    try {
      await definirPrecoToken({
        provedorLlm: dados.provedorLlm,
        modelo: dados.modelo,
        creditosPor1kTokensEntrada: Number(dados.creditosPor1kTokensEntrada),
        creditosPor1kTokensSaida: Number(dados.creditosPor1kTokensSaida),
      });
      showSuccess('Preço salvo.');
      reset({ provedorLlm: dados.provedorLlm, modelo: '', creditosPor1kTokensEntrada: 0, creditosPor1kTokensSaida: 0 });
      carregar();
    } catch (e: any) {
      showError(e.message ?? 'Não foi possível salvar o preço');
    }
  }

  async function aoRemover(id: string) {
    if (!window.confirm('Remover este preço? Entradas da cadeia global com esse provedor/modelo deixam de poder ser usadas até cadastrar de novo.')) return;
    try {
      await removerPrecoToken(id);
      carregar();
    } catch (e: any) {
      showError(e.message);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Preço por token (cadeia global)</CardTitle>
        <p className="text-xs text-muted-foreground">
          Crédito cobrado por 1.000 tokens, por provedor+modelo -- só se aplica quando a execução usa a cadeia
          global (chave da Jota). Sem preço cadastrado, essa entrada da cadeia nunca é usada.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <form onSubmit={handleSubmit(aoSalvar)} className="grid grid-cols-1 gap-2 sm:grid-cols-5 sm:items-end">
          <div>
            <label className="mb-1 block text-xs font-medium">Provedor</label>
            <select {...register('provedorLlm')} className="w-full rounded-md border px-3 py-2 text-sm">
              {PROVEDORES.map((p) => (
                <option key={p.valor} value={p.valor}>
                  {p.rotulo}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Modelo *</label>
            <input {...register('modelo', { required: true })} placeholder="ex: claude-sonnet-5" className="w-full rounded-md border px-3 py-2 text-sm" />
            {errors.modelo && <p className="text-xs text-destructive">Obrigatório</p>}
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Créditos / 1k entrada</label>
            <input type="number" step="0.0001" min="0" {...register('creditosPor1kTokensEntrada', { required: true, valueAsNumber: true, min: 0 })} className="w-full rounded-md border px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Créditos / 1k saída</label>
            <input type="number" step="0.0001" min="0" {...register('creditosPor1kTokensSaida', { required: true, valueAsNumber: true, min: 0 })} className="w-full rounded-md border px-3 py-2 text-sm" />
          </div>
          <Button type="submit" size="sm" disabled={isSubmitting}>
            Salvar preço
          </Button>
        </form>

        {carregando ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : precos.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum preço cadastrado ainda.</p>
        ) : (
          <ul className="space-y-1">
            {precos.map((p) => (
              <li key={p.id} className="flex items-center justify-between rounded-md border px-3 py-1.5 text-sm">
                <span>
                  {ROTULO_PROVEDOR[p.provedorLlm]} <span className="font-mono text-xs text-muted-foreground">{p.modelo}</span> -- entrada{' '}
                  {p.creditosPor1kTokensEntrada}/1k, saída {p.creditosPor1kTokensSaida}/1k
                </span>
                <Button size="sm" variant="ghost" className="text-destructive" onClick={() => aoRemover(p.id)}>
                  Remover
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export default function AdminAgentesIaConfiguracao() {
  const { usuario } = useSelector((state: any) => state.autenticacao);
  const podeVer = usuario?.papel === 'SUPER_ADMIN';

  if (!usuario) return null;

  if (!podeVer) {
    return (
      <LayoutPrincipal>
        <p className="text-sm text-muted-foreground">Você não tem acesso a esta tela.</p>
      </LayoutPrincipal>
    );
  }

  return (
    <LayoutPrincipal>
      <h1 className="mb-6 flex items-center text-2xl font-bold md:text-3xl">
        <Settings2 className="mr-2 h-6 w-6" /> Agentes -- Configuração
      </h1>
      <div className="space-y-6">
        <SecaoCadeiaGlobal />
        <SecaoPrecosTokens />
      </div>
    </LayoutPrincipal>
  );
}
