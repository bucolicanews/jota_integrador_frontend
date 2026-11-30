import { useEffect, useState } from 'react';
import { obterConfiguracaoLancamentosNfse, salvarConfiguracaoLancamentosNfse } from '../../servicos/nfseEmitidas';
import { listarPlanoContas } from '../../servicos/planoContas';
import { showError, showSuccess } from '../../utils/toast';

/** Contas usadas quando uma NFS-e emitida por aqui é transmitida com sucesso (ou conciliada
 * externamente) -- gera a conta a receber + lançamento (Débito ativo/Crédito receita). Emissão
 * de NFS-e é sempre venda de serviço, por isso só esse par (sem entrada/saída como em
 * SecaoLancamentosNotasFiscais.jsx). Mesmo padrão de SecaoLancamentosEsocial.jsx. */
export default function SecaoLancamentosNfseEmitidas({ empresaId }) {
  const [contas, setContas] = useState([]);
  const [contaAtivoId, setContaAtivoId] = useState('');
  const [contaReceitaId, setContaReceitaId] = useState('');
  const [contaCaixaId, setContaCaixaId] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    setCarregando(true);
    Promise.all([listarPlanoContas(empresaId), obterConfiguracaoLancamentosNfse(empresaId)])
      .then(([dadosContas, config]) => {
        setContas(dadosContas);
        setContaAtivoId(config?.contaAtivoId ?? '');
        setContaReceitaId(config?.contaReceitaId ?? '');
        setContaCaixaId(config?.contaCaixaId ?? '');
      })
      .catch((erro) => showError(erro.message))
      .finally(() => setCarregando(false));
  }, [empresaId]);

  const contasAnaliticas = contas.filter((c) => !c.sintetica && c.ativa);
  const contasAtivo = contasAnaliticas.filter((c) => c.grupo === 'ativo');
  const contasReceita = contasAnaliticas.filter((c) => c.grupo === 'receita');
  const contasCaixaBanco = contasAnaliticas.filter((c) => c.contaCaixaBanco);

  async function salvar() {
    setSalvando(true);
    try {
      await salvarConfiguracaoLancamentosNfse(empresaId, { contaAtivoId, contaReceitaId, contaCaixaId: contaCaixaId || null });
      showSuccess('Configuração salva.');
    } catch (erro) {
      showError(erro.message);
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) return <p className="text-sm text-gray-500">Carregando...</p>;

  if (!contasAtivo.length || !contasReceita.length) {
    return (
      <p className="text-sm text-gray-500">
        Cadastre ao menos uma conta analítica de ativo e uma de receita no Plano de Contas desta empresa antes de configurar.
      </p>
    );
  }

  const podeSalvar = contaAtivoId && contaReceitaId;

  return (
    <div className="space-y-4">
      <p className="text-xs text-gray-500">
        Toda vez que uma NFS-e emitida for transmitida com sucesso (ou conciliada com uma emissão feita direto no Portal Nacional),
        este par de contas é usado pra gerar a conta a receber e o lançamento em partida dobrada -- sem essa configuração, a nota
        fica marcada "sem lançamento" e precisa do botão manual "Efetuar lançamento".
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Clientes a receber (débito)</label>
          <select
            value={contaAtivoId}
            onChange={(e) => setContaAtivoId(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">Selecione...</option>
            {contasAtivo.map((conta) => (
              <option key={conta.id} value={conta.id}>
                {conta.codigo} -- {conta.nome}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Receita de serviços (crédito)</label>
          <select
            value={contaReceitaId}
            onChange={(e) => setContaReceitaId(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">Selecione...</option>
            {contasReceita.map((conta) => (
              <option key={conta.id} value={conta.id}>
                {conta.codigo} -- {conta.nome}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="rounded-md border border-dashed border-gray-300 p-3">
        <label className="mb-1 block text-sm font-medium text-gray-700">Conta de recebimento à vista (opcional)</label>
        <p className="mb-2 text-xs text-gray-500">
          Se preenchida, no momento de gerar o lançamento (importação em lote ou botão "Efetuar lançamento") o contador pode marcar a
          nota como recebida à vista -- lança direto nessa conta (Débito Caixa/Banco, Crédito Receita), sem passar por Contas a
          Receber. Deixe em branco pra só permitir a prazo.
        </p>
        <select
          value={contaCaixaId}
          onChange={(e) => setContaCaixaId(e.target.value)}
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
        >
          <option value="">Nenhuma -- só a prazo (Contas a Receber)</option>
          {contasCaixaBanco.map((conta) => (
            <option key={conta.id} value={conta.id}>
              {conta.codigo} -- {conta.nome}
            </option>
          ))}
        </select>
      </div>

      <button
        type="button"
        onClick={salvar}
        disabled={salvando || !podeSalvar}
        className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
      >
        {salvando ? 'Salvando...' : 'Salvar configuração'}
      </button>
    </div>
  );
}
