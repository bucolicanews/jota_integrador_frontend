import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import PasswordToggleButton from '../../componentes/ui/PasswordToggleButton';
import { listarPlanoContas } from '../../servicos/planoContas';
import { obterConfiguracaoAgente, salvarConfiguracaoAgente } from '../../servicos/agenteComprovantes';

const PROVEDORES = [
  { valor: 'anthropic', rotulo: 'Anthropic (Claude)' },
  { valor: 'openai', rotulo: 'OpenAI (GPT)' },
  { valor: 'grok', rotulo: 'xAI (Grok)' },
  { valor: 'gemini', rotulo: 'Google (Gemini)' },
];

export default function SecaoConfiguracaoLlm({ empresaId }) {
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState(null);
  const [mensagemSalvo, setMensagemSalvo] = useState(null);
  const [chaveVisivel, setChaveVisivel] = useState(false);
  const [contasCaixaBanco, setContasCaixaBanco] = useState([]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { isDirty, dirtyFields },
  } = useForm({ defaultValues: { provedorLlm: 'anthropic', chaveApi: '', contaCaixaBancoPadraoId: '', ativo: false } });

  useEffect(() => {
    setCarregando(true);
    Promise.all([
      obterConfiguracaoAgente(empresaId),
      listarPlanoContas(empresaId).then((contas) => contas.filter((c) => !c.sintetica && c.contaCaixaBanco && c.ativa !== false)),
    ])
      .then(([configuracao, contas]) => {
        setContasCaixaBanco(contas);
        reset({
          provedorLlm: configuracao?.provedorLlm ?? 'anthropic',
          // Chave vem decifrada do backend só pra reedição -- nunca logar/exibir fora do campo mascarado (mesmo tratamento de SecaoCredenciaisExternas).
          chaveApi: configuracao?.chaveApi ?? '',
          contaCaixaBancoPadraoId: configuracao?.contaCaixaBancoPadraoId ?? '',
          ativo: configuracao?.ativo ?? false,
        });
      })
      .catch((erroRequisicao) => setErro(erroRequisicao.message))
      .finally(() => setCarregando(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresaId]);

  async function aoSalvar(dados) {
    setSalvando(true);
    setErro(null);
    setMensagemSalvo(null);
    try {
      await salvarConfiguracaoAgente(empresaId, {
        provedorLlm: dados.provedorLlm,
        // Só manda a chave se o campo foi de fato tocado -- intocado nunca sobrescreve a já salva.
        ...(dirtyFields.chaveApi && dados.chaveApi ? { chaveApi: dados.chaveApi } : {}),
        contaCaixaBancoPadraoId: dados.contaCaixaBancoPadraoId || null,
        ativo: dados.ativo,
      });
      reset(dados);
      setMensagemSalvo('Configuração salva.');
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message ?? 'Não foi possível salvar a configuração');
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) return <p className="text-sm text-gray-500">Carregando...</p>;

  return (
    <form onSubmit={handleSubmit(aoSalvar)} className="space-y-3">
      <p className="text-xs text-gray-500">
        Provedor de LLM usado pra ler os comprovantes mandados pro bot do Telegram. A chave fica cifrada no banco, só decifrada aqui pra você
        reeditar.
      </p>

      <div>
        <label className="mb-1 block text-sm font-medium text-gray-700">Provedor</label>
        <select {...register('provedorLlm')} className="w-full max-w-xs rounded-md border border-gray-300 px-3 py-2 text-sm">
          {PROVEDORES.map((p) => (
            <option key={p.valor} value={p.valor}>
              {p.rotulo}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-gray-700">Chave de API</label>
        <div className="relative max-w-md">
          <input
            type={chaveVisivel ? 'text' : 'password'}
            autoComplete="off"
            {...register('chaveApi')}
            className="w-full rounded-md border border-gray-300 px-3 py-2 pr-10 text-sm"
          />
          <PasswordToggleButton visible={chaveVisivel} onToggle={() => setChaveVisivel((v) => !v)} />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-gray-700">Conta caixa/banco padrão</label>
        <select {...register('contaCaixaBancoPadraoId')} className="w-full max-w-xs rounded-md border border-gray-300 px-3 py-2 text-sm">
          <option value="">Selecione...</option>
          {contasCaixaBanco.map((conta) => (
            <option key={conta.id} value={conta.id}>
              {conta.codigo} -- {conta.nome}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-gray-500">Conta de onde sai o dinheiro quando um comprovante for confirmado.</p>
      </div>

      <label className="flex items-center gap-2 text-sm text-gray-700">
        <input type="checkbox" {...register('ativo')} className="h-4 w-4 rounded border-gray-300" />
        Agente ativo
      </label>

      {erro && <p className="text-sm text-red-600">{erro}</p>}

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="submit"
          disabled={salvando || !isDirty}
          className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
        >
          {salvando ? 'Salvando...' : 'Salvar configuração'}
        </button>
        {mensagemSalvo && <span className="text-sm text-green-700">{mensagemSalvo}</span>}
      </div>
    </form>
  );
}
