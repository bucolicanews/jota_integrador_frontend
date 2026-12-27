import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { listarPlanoContas } from '../../servicos/planoContas';
import { listarMapeamentosCategoria, removerMapeamentoCategoria, salvarMapeamentoCategoria } from '../../servicos/agenteComprovantes';

export default function SecaoMapeamentosCategoriaConta({ empresaId }) {
  const [mapeamentos, setMapeamentos] = useState([]);
  const [contasDespesa, setContasDespesa] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState(null);

  const { register, handleSubmit, reset } = useForm({ defaultValues: { categoria: '', contaId: '', palavrasChave: '' } });

  async function carregar() {
    setCarregando(true);
    try {
      const [listaMapeamentos, listaContas] = await Promise.all([
        listarMapeamentosCategoria(empresaId),
        listarPlanoContas(empresaId).then((contas) => contas.filter((c) => !c.sintetica && c.grupo === 'despesa' && c.ativa !== false)),
      ]);
      setMapeamentos(listaMapeamentos);
      setContasDespesa(listaContas);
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

  async function aoAdicionar(dados) {
    setSalvando(true);
    setErro(null);
    try {
      await salvarMapeamentoCategoria(empresaId, {
        categoria: dados.categoria,
        contaId: dados.contaId,
        palavrasChave: dados.palavrasChave
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean),
      });
      reset({ categoria: '', contaId: '', palavrasChave: '' });
      await carregar();
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message ?? 'Não foi possível salvar o mapeamento');
    } finally {
      setSalvando(false);
    }
  }

  async function aoRemover(id) {
    try {
      await removerMapeamentoCategoria(empresaId, id);
      await carregar();
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message);
    }
  }

  if (carregando) return <p className="text-sm text-gray-500">Carregando...</p>;

  return (
    <div>
      <h2 className="mb-2 text-sm font-semibold text-gray-900">Categoria -- conta de despesa</h2>
      <p className="mb-4 text-sm text-gray-600">
        Quando a LLM sugerir uma categoria, o sistema procura aqui a conta de despesa certa. Sem match, cai em "despesas a classificar" pra
        revisão manual.
      </p>

      {erro && <p className="mb-3 rounded-md bg-red-50 p-3 text-sm text-red-700">{erro}</p>}

      <table className="mb-4 w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200 text-left text-gray-500">
            <th className="py-2 font-medium">Categoria</th>
            <th className="py-2 font-medium">Conta</th>
            <th className="py-2 font-medium">Palavras-chave</th>
            <th className="py-2" />
          </tr>
        </thead>
        <tbody>
          {mapeamentos.map((m) => {
            const conta = contasDespesa.find((c) => c.id === m.contaId);
            return (
              <tr key={m.id} className="border-b border-gray-100">
                <td className="py-2">{m.categoria}</td>
                <td className="py-2">{conta ? `${conta.codigo} -- ${conta.nome}` : m.contaId}</td>
                <td className="py-2 text-gray-500">{m.palavrasChave.join(', ')}</td>
                <td className="py-2 text-right">
                  <button type="button" onClick={() => aoRemover(m.id)} className="text-xs font-medium text-red-600 hover:underline">
                    Remover
                  </button>
                </td>
              </tr>
            );
          })}
          {mapeamentos.length === 0 && (
            <tr>
              <td colSpan={4} className="py-3 text-center text-gray-400">
                Nenhum mapeamento ainda.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <form onSubmit={handleSubmit(aoAdicionar)} className="flex flex-wrap items-end gap-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-700">Categoria</label>
          <input
            {...register('categoria', { required: true })}
            placeholder="ex: combustível"
            className="rounded-md border border-gray-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-700">Conta</label>
          <select {...register('contaId', { required: true })} className="rounded-md border border-gray-300 px-3 py-2 text-sm">
            <option value="">Selecione...</option>
            {contasDespesa.map((conta) => (
              <option key={conta.id} value={conta.id}>
                {conta.codigo} -- {conta.nome}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-700">Palavras-chave (vírgula)</label>
          <input {...register('palavrasChave')} placeholder="ex: posto, gasolina" className="rounded-md border border-gray-300 px-3 py-2 text-sm" />
        </div>
        <button
          type="submit"
          disabled={salvando}
          className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {salvando ? 'Salvando...' : 'Adicionar'}
        </button>
      </form>
    </div>
  );
}
