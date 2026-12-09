import { useEffect, useState } from 'react';
import { obterConfiguracaoLancamentosFolha, salvarConfiguracaoLancamentosFolha } from '../../servicos/folhaPagamento';
import { listarPlanoContas } from '../../servicos/planoContas';
import { showError, showSuccess } from '../../utils/toast';

/** Contas usadas quando a folha é fechada -- salário e INSS são obrigatórios (toda folha
 * calcula os 2), IRRF/FGTS/INSS patronal são opcionais (só lança se as 2 contas do par
 * estiverem preenchidas). Mesmo padrão de SecaoLancamentosEsocial.jsx. */
export default function SecaoLancamentosFolha({ empresaId }) {
  const [contas, setContas] = useState([]);
  const [contaDespesaSalarioId, setContaDespesaSalarioId] = useState('');
  const [contaPassivoSalarioAPagarId, setContaPassivoSalarioAPagarId] = useState('');
  const [contaDespesaInssId, setContaDespesaInssId] = useState('');
  const [contaPassivoInssId, setContaPassivoInssId] = useState('');
  const [contaDespesaIrrfId, setContaDespesaIrrfId] = useState('');
  const [contaPassivoIrrfId, setContaPassivoIrrfId] = useState('');
  const [contaDespesaFgtsId, setContaDespesaFgtsId] = useState('');
  const [contaPassivoFgtsId, setContaPassivoFgtsId] = useState('');
  const [contaDespesaInssPatronalId, setContaDespesaInssPatronalId] = useState('');
  const [contaPassivoInssPatronalId, setContaPassivoInssPatronalId] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    setCarregando(true);
    Promise.all([listarPlanoContas(empresaId), obterConfiguracaoLancamentosFolha(empresaId)])
      .then(([dadosContas, config]) => {
        setContas(dadosContas);
        setContaDespesaSalarioId(config?.contaDespesaSalarioId ?? '');
        setContaPassivoSalarioAPagarId(config?.contaPassivoSalarioAPagarId ?? '');
        setContaDespesaInssId(config?.contaDespesaInssId ?? '');
        setContaPassivoInssId(config?.contaPassivoInssId ?? '');
        setContaDespesaIrrfId(config?.contaDespesaIrrfId ?? '');
        setContaPassivoIrrfId(config?.contaPassivoIrrfId ?? '');
        setContaDespesaFgtsId(config?.contaDespesaFgtsId ?? '');
        setContaPassivoFgtsId(config?.contaPassivoFgtsId ?? '');
        setContaDespesaInssPatronalId(config?.contaDespesaInssPatronalId ?? '');
        setContaPassivoInssPatronalId(config?.contaPassivoInssPatronalId ?? '');
      })
      .catch((erro) => showError(erro.message))
      .finally(() => setCarregando(false));
  }, [empresaId]);

  const contasAnaliticas = contas.filter((c) => !c.sintetica && c.ativa);
  const contasDespesa = contasAnaliticas.filter((c) => c.grupo === 'despesa');
  const contasPassivo = contasAnaliticas.filter((c) => c.grupo === 'passivo');

  async function salvar() {
    setSalvando(true);
    try {
      await salvarConfiguracaoLancamentosFolha(empresaId, {
        contaDespesaSalarioId,
        contaPassivoSalarioAPagarId,
        contaDespesaInssId,
        contaPassivoInssId,
        contaDespesaIrrfId: contaDespesaIrrfId || null,
        contaPassivoIrrfId: contaPassivoIrrfId || null,
        contaDespesaFgtsId: contaDespesaFgtsId || null,
        contaPassivoFgtsId: contaPassivoFgtsId || null,
        contaDespesaInssPatronalId: contaDespesaInssPatronalId || null,
        contaPassivoInssPatronalId: contaPassivoInssPatronalId || null,
      });
      showSuccess('Configuração salva.');
    } catch (erro) {
      showError(erro.message);
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) return <p className="text-sm text-gray-500">Carregando...</p>;

  if (!contasDespesa.length || !contasPassivo.length) {
    return <p className="text-sm text-gray-500">Cadastre ao menos uma conta analítica de despesa e uma de passivo no Plano de Contas desta empresa antes de configurar.</p>;
  }

  const podeSalvar = contaDespesaSalarioId && contaPassivoSalarioAPagarId && contaDespesaInssId && contaPassivoInssId;

  const seletor = (valor, aoMudar, lista, placeholder = 'Selecione...') => (
    <select value={valor} onChange={(e) => aoMudar(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm">
      <option value="">{placeholder}</option>
      {lista.map((conta) => (
        <option key={conta.id} value={conta.id}>
          {conta.codigo} -- {conta.nome}
        </option>
      ))}
    </select>
  );

  return (
    <div className="space-y-4">
      <p className="text-xs text-gray-500">
        Toda vez que uma folha for fechada, este conjunto de contas é usado pra gerar os títulos a pagar (débito despesa, crédito passivo) -- salário e
        INSS são obrigatórios, os demais só lançam se as 2 contas do par estiverem preenchidas.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Despesa com salários (débito)</label>
          {seletor(contaDespesaSalarioId, setContaDespesaSalarioId, contasDespesa)}
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Salários a pagar (crédito)</label>
          {seletor(contaPassivoSalarioAPagarId, setContaPassivoSalarioAPagarId, contasPassivo)}
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Despesa com INSS (débito)</label>
          {seletor(contaDespesaInssId, setContaDespesaInssId, contasDespesa)}
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">INSS a recolher (crédito)</label>
          {seletor(contaPassivoInssId, setContaPassivoInssId, contasPassivo)}
        </div>
      </div>

      <div className="rounded-md border border-dashed border-gray-300 p-3">
        <label className="mb-1 block text-sm font-medium text-gray-700">IRRF (opcional)</label>
        <div className="grid gap-3 sm:grid-cols-2">
          {seletor(contaDespesaIrrfId, setContaDespesaIrrfId, contasDespesa, 'Nenhuma -- não lança IRRF')}
          {seletor(contaPassivoIrrfId, setContaPassivoIrrfId, contasPassivo, 'Nenhuma -- não lança IRRF')}
        </div>
      </div>

      <div className="rounded-md border border-dashed border-gray-300 p-3">
        <label className="mb-1 block text-sm font-medium text-gray-700">FGTS (opcional)</label>
        <div className="grid gap-3 sm:grid-cols-2">
          {seletor(contaDespesaFgtsId, setContaDespesaFgtsId, contasDespesa, 'Nenhuma -- não lança FGTS')}
          {seletor(contaPassivoFgtsId, setContaPassivoFgtsId, contasPassivo, 'Nenhuma -- não lança FGTS')}
        </div>
      </div>

      <div className="rounded-md border border-dashed border-gray-300 p-3">
        <label className="mb-1 block text-sm font-medium text-gray-700">INSS patronal/RAT/terceiros (opcional)</label>
        <div className="grid gap-3 sm:grid-cols-2">
          {seletor(contaDespesaInssPatronalId, setContaDespesaInssPatronalId, contasDespesa, 'Nenhuma -- não lança patronal')}
          {seletor(contaPassivoInssPatronalId, setContaPassivoInssPatronalId, contasPassivo, 'Nenhuma -- não lança patronal')}
        </div>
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
