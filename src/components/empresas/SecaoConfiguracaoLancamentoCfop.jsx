import { useEffect, useState } from 'react';
import { listarCfops, listarConfiguracoesLancamentoCfop, salvarConfiguracaoLancamentoCfop } from '../../servicos/notasFiscais';
import { listarPlanoContas } from '../../servicos/planoContas';
import { showError, showSuccess } from '../../utils/toast';

/** Conta de débito (despesa/custo/ativo) usada por AprovarNotaFiscalUseCase pra cada CFOP de
 * compra que a empresa usa -- sem essa config, aprovar uma nota com aquele CFOP falha com erro
 * nomeando o CFOP. Catálogo é nacional (cfops, igual pra todas as empresas); só a conta é por
 * empresa. */
export default function SecaoConfiguracaoLancamentoCfop({ empresaId }) {
  const [cfops, setCfops] = useState([]);
  const [configs, setConfigs] = useState([]);
  const [contas, setContas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [cfopSelecionado, setCfopSelecionado] = useState('');
  const [contaSelecionada, setContaSelecionada] = useState('');

  function carregar() {
    setCarregando(true);
    Promise.all([listarCfops(empresaId), listarConfiguracoesLancamentoCfop(empresaId), listarPlanoContas(empresaId)])
      .then(([listaCfops, listaConfigs, listaContas]) => {
        setCfops(listaCfops);
        setConfigs(listaConfigs);
        setContas(listaContas);
      })
      .catch((erro) => showError(erro.message))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, [empresaId]);

  const contasAnaliticas = contas.filter((c) => !c.sintetica && c.ativa && ['despesa', 'custo', 'ativo'].includes(c.grupo));
  const configsPorCfop = new Map(configs.map((c) => [c.cfop, c]));
  const cfopsPorTipo = {
    entrada_estadual: cfops.filter((c) => c.tipoOperacao === 'entrada_estadual'),
    entrada_interestadual: cfops.filter((c) => c.tipoOperacao === 'entrada_interestadual'),
    entrada_exterior: cfops.filter((c) => c.tipoOperacao === 'entrada_exterior'),
  };

  async function salvar() {
    if (!cfopSelecionado || !contaSelecionada) {
      showError('Selecione o CFOP e a conta de débito.');
      return;
    }
    setSalvando(true);
    try {
      await salvarConfiguracaoLancamentoCfop(empresaId, { cfop: cfopSelecionado, contaDebitoId: contaSelecionada });
      showSuccess('Configuração salva.');
      setCfopSelecionado('');
      setContaSelecionada('');
      carregar();
    } catch (erro) {
      showError(erro.message);
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) return <p className="text-sm text-gray-500">Carregando...</p>;

  if (!contasAnaliticas.length) {
    return <p className="text-sm text-gray-500">Cadastre ao menos uma conta analítica de despesa, custo ou ativo no Plano de Contas desta empresa antes de configurar.</p>;
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-gray-500">
        Toda vez que uma nota fiscal de compra (entrada) for aprovada, o CFOP de cada item é usado pra achar a conta de débito aqui
        configurada -- sem essa config, a aprovação falha nomeando o CFOP que falta.
      </p>

      {configs.length > 0 && (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs text-gray-500">
              <tr>
                <th className="px-3 py-2">CFOP</th>
                <th className="px-3 py-2">Conta de débito</th>
              </tr>
            </thead>
            <tbody>
              {configs.map((config) => {
                const cfop = cfops.find((c) => c.codigo === config.cfop);
                const conta = contas.find((c) => c.id === config.contaDebitoId);
                return (
                  <tr key={config.cfop} className="border-t">
                    <td className="px-3 py-2">
                      {config.cfop} {cfop && `-- ${cfop.descricao}`}
                    </td>
                    <td className="px-3 py-2">{conta ? `${conta.codigo} -- ${conta.nome}` : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">CFOP</label>
          <select
            value={cfopSelecionado}
            onChange={(e) => setCfopSelecionado(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">Selecione...</option>
            <optgroup label="Entrada estadual (1xxx)">
              {cfopsPorTipo.entrada_estadual.map((c) => (
                <option key={c.codigo} value={c.codigo}>
                  {c.codigo}{configsPorCfop.has(c.codigo) ? ' (configurado)' : ''} -- {c.descricao}
                </option>
              ))}
            </optgroup>
            <optgroup label="Entrada interestadual (2xxx)">
              {cfopsPorTipo.entrada_interestadual.map((c) => (
                <option key={c.codigo} value={c.codigo}>
                  {c.codigo}{configsPorCfop.has(c.codigo) ? ' (configurado)' : ''} -- {c.descricao}
                </option>
              ))}
            </optgroup>
            <optgroup label="Entrada do exterior (3xxx)">
              {cfopsPorTipo.entrada_exterior.map((c) => (
                <option key={c.codigo} value={c.codigo}>
                  {c.codigo}{configsPorCfop.has(c.codigo) ? ' (configurado)' : ''} -- {c.descricao}
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Conta de débito (despesa/custo/ativo)</label>
          <select
            value={contaSelecionada}
            onChange={(e) => setContaSelecionada(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">Selecione...</option>
            {contasAnaliticas.map((conta) => (
              <option key={conta.id} value={conta.id}>
                {conta.codigo} -- {conta.nome}
              </option>
            ))}
          </select>
        </div>
      </div>

      <button
        type="button"
        onClick={salvar}
        disabled={salvando}
        className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
      >
        {salvando ? 'Salvando...' : 'Salvar configuração do CFOP'}
      </button>
    </div>
  );
}
