import { useEffect, useState } from 'react';
import { obterConfiguracaoEfdContribuicoes, salvarConfiguracaoEfdContribuicoes, gerarEfdContribuicoes } from '../../servicos/notasFiscais';
import { showError, showSuccess } from '../../utils/toast';

const OPCOES_ATIVIDADE = [
  { valor: '0', rotulo: 'Industrial' },
  { valor: '1', rotulo: 'Prestador de serviços' },
  { valor: '2', rotulo: 'Comércio' },
  { valor: '3', rotulo: 'Parágrafos 6º/8º/9º art. 3º Lei 9.718/98' },
  { valor: '4', rotulo: 'Imobiliária' },
  { valor: '9', rotulo: 'Outros' },
];

/** Dados cadastrais/fiscais exigidos pelo arquivo EFD Contribuições (SPED PIS/COFINS) que não
 * existem em nenhuma outra tela -- ver GerarEfdContribuicoesUseCase. Só regime cumulativo
 * (Lucro Presumido) é suportado nesta versão; "não-cumulativo" bloqueia a geração com erro
 * claro (crédito de compra via M100/M105 ainda não implementado). */
export default function SecaoEfdContribuicoes({ empresaId }) {
  const [uf, setUf] = useState('');
  const [inscricaoEstadual, setInscricaoEstadual] = useState('');
  const [indicadorAtividade, setIndicadorAtividade] = useState('2');
  const [regimeApuracao, setRegimeApuracao] = useState('cumulativo');
  const [contabilistaNome, setContabilistaNome] = useState('');
  const [contabilistaCpf, setContabilistaCpf] = useState('');
  const [contabilistaCrc, setContabilistaCrc] = useState('');
  const [codVersaoLeiaute, setCodVersaoLeiaute] = useState('006');
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);

  const [competencia, setCompetencia] = useState(new Date().toISOString().slice(0, 7));
  const [gerando, setGerando] = useState(false);

  useEffect(() => {
    setCarregando(true);
    obterConfiguracaoEfdContribuicoes(empresaId)
      .then((config) => {
        setUf(config?.uf ?? '');
        setInscricaoEstadual(config?.inscricaoEstadual ?? '');
        setIndicadorAtividade(config?.indicadorAtividade ?? '2');
        setRegimeApuracao(config?.regimeApuracao ?? 'cumulativo');
        setContabilistaNome(config?.contabilistaNome ?? '');
        setContabilistaCpf(config?.contabilistaCpf ?? '');
        setContabilistaCrc(config?.contabilistaCrc ?? '');
        setCodVersaoLeiaute(config?.codVersaoLeiaute ?? '006');
      })
      .catch((erro) => showError(erro.message))
      .finally(() => setCarregando(false));
  }, [empresaId]);

  async function salvar() {
    setSalvando(true);
    try {
      await salvarConfiguracaoEfdContribuicoes(empresaId, {
        uf: uf || null,
        inscricaoEstadual: inscricaoEstadual || null,
        indicadorAtividade,
        regimeApuracao,
        contabilistaNome: contabilistaNome || null,
        contabilistaCpf: contabilistaCpf || null,
        contabilistaCrc: contabilistaCrc || null,
        codVersaoLeiaute,
      });
      showSuccess('Configuração salva.');
    } catch (erro) {
      showError(erro.message);
    } finally {
      setSalvando(false);
    }
  }

  async function gerar() {
    setGerando(true);
    try {
      const blob = await gerarEfdContribuicoes(empresaId, competencia);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `efd-contribuicoes-${competencia}.txt`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (erro) {
      showError(erro.message ?? 'Não foi possível gerar o arquivo');
    } finally {
      setGerando(false);
    }
  }

  if (carregando) return <p className="text-sm text-gray-500">Carregando...</p>;

  return (
    <div className="space-y-4">
      <p className="text-xs text-gray-500">
        Dados exigidos pelo arquivo EFD Contribuições (SPED PIS/COFINS). Só regime <strong>cumulativo</strong> (Lucro Presumido) é
        suportado nesta versão -- "não-cumulativo" (Lucro Real, crédito de compra) bloqueia a geração com erro claro.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">UF</label>
          <input
            value={uf}
            onChange={(e) => setUf(e.target.value.toUpperCase().slice(0, 2))}
            placeholder="SP"
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Inscrição Estadual</label>
          <input
            value={inscricaoEstadual}
            onChange={(e) => setInscricaoEstadual(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Indicador de atividade</label>
          <select
            value={indicadorAtividade}
            onChange={(e) => setIndicadorAtividade(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          >
            {OPCOES_ATIVIDADE.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.rotulo}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Regime de apuração PIS/COFINS</label>
          <select
            value={regimeApuracao}
            onChange={(e) => setRegimeApuracao(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="cumulativo">Cumulativo (Lucro Presumido)</option>
            <option value="nao_cumulativo">Não-cumulativo (Lucro Real) -- geração bloqueada nesta versão</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Contabilista -- nome</label>
          <input
            value={contabilistaNome}
            onChange={(e) => setContabilistaNome(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Contabilista -- CPF</label>
          <input
            value={contabilistaCpf}
            onChange={(e) => setContabilistaCpf(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Contabilista -- CRC</label>
          <input
            value={contabilistaCrc}
            onChange={(e) => setContabilistaCrc(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Código da versão do leiaute (COD_VER)
          </label>
          <input
            value={codVersaoLeiaute}
            onChange={(e) => setCodVersaoLeiaute(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          />
          <p className="mt-1 text-xs text-gray-500">Confirme o valor vigente na Tabela de Versão do Leiaute (Portal SPED) antes de transmitir.</p>
        </div>
      </div>

      <button
        type="button"
        onClick={salvar}
        disabled={salvando}
        className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
      >
        {salvando ? 'Salvando...' : 'Salvar configuração'}
      </button>

      <div className="rounded-md border border-dashed border-gray-300 p-3">
        <label className="mb-1 block text-sm font-medium text-gray-700">Gerar arquivo</label>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-xs text-gray-500">Competência</label>
            <input type="month" value={competencia} onChange={(e) => setCompetencia(e.target.value)} className="rounded-md border border-gray-300 px-3 py-2 text-sm" />
          </div>
          <button
            type="button"
            onClick={gerar}
            disabled={gerando}
            className="rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
          >
            {gerando ? 'Gerando...' : 'Gerar EFD Contribuições'}
          </button>
        </div>
      </div>
    </div>
  );
}
