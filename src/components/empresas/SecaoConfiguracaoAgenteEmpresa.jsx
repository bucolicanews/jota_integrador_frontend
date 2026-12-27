import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { listarPlanoContas } from '../../servicos/planoContas';
import { obterConfiguracaoAgenteEmpresa, salvarConfiguracaoAgenteEmpresa } from '../../servicos/agenteComprovantes';

export default function SecaoConfiguracaoAgenteEmpresa({ empresaId }) {
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState(null);
  const [mensagemSalvo, setMensagemSalvo] = useState(null);
  const [contasCaixaBanco, setContasCaixaBanco] = useState([]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { isDirty },
  } = useForm({ defaultValues: { contaCaixaBancoPadraoId: '', ativo: false } });

  useEffect(() => {
    setCarregando(true);
    Promise.all([
      obterConfiguracaoAgenteEmpresa(empresaId),
      listarPlanoContas(empresaId).then((contas) => contas.filter((c) => !c.sintetica && c.contaCaixaBanco && c.ativa !== false)),
    ])
      .then(([configuracao, contas]) => {
        setContasCaixaBanco(contas);
        reset({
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
      await salvarConfiguracaoAgenteEmpresa(empresaId, {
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
