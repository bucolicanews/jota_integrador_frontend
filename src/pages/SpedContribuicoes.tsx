import { useEffect, useState } from 'react';
import { Download, Loader2, Save } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import { baixarEfdContribuicoes, obterConfiguracaoEfdContribuicoes, salvarConfiguracaoEfdContribuicoes } from '../servicos/efdContribuicoes';
import { showError, showSuccess } from '../utils/toast';

const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG',
  'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

const ATIVIDADES = [
  { valor: '2', rotulo: 'Comércio' },
  { valor: '1', rotulo: 'Prestador de serviços' },
  { valor: '0', rotulo: 'Industrial' },
  { valor: '3', rotulo: 'Lei 9.718/98 art. 3º §§6º/8º/9º' },
  { valor: '4', rotulo: 'Imobiliária' },
  { valor: '9', rotulo: 'Outros' },
];

// Tabela Versão (registro 0000 campo COD_VER), item 3.1.1 do Anexo Único do ADE Cofis nº
// 34/2010 -- diferente da tabela do EFD ICMS/IPI, não conseguimos confirmar o valor vigente
// atual contra fonte oficial (só "004" confirmado documentalmente, Guia Prático v1.27/2018).
// "006" é o valor assumido no sistema desde a migration original, nunca confirmado.
const VERSOES_LEIAUTE = [
  { valor: '006', rotulo: '006 -- assumido no sistema (não confirmado, confira o ADE Cofis 34)' },
  { valor: '004', rotulo: '004 -- confirmado vigente a partir de 2018 (Guia Prático v1.27)' },
];

function mesAnterior(): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return d.toISOString().slice(0, 7);
}

interface ConfiguracaoEfdContribuicoes {
  uf: string | null;
  inscricaoEstadual: string | null;
  indicadorAtividade: '0' | '1' | '2' | '3' | '4' | '9';
  regimeApuracao: 'cumulativo' | 'nao_cumulativo';
  contabilistaNome: string | null;
  contabilistaCpf: string | null;
  contabilistaCrc: string | null;
  codVersaoLeiaute: string;
}

const CONFIGURACAO_PADRAO: ConfiguracaoEfdContribuicoes = {
  uf: null,
  inscricaoEstadual: null,
  indicadorAtividade: '2',
  regimeApuracao: 'cumulativo',
  contabilistaNome: null,
  contabilistaCpf: null,
  contabilistaCrc: null,
  codVersaoLeiaute: '006',
};

export default function SpedContribuicoes() {
  const { empresaId } = useEmpresaAtiva();
  const [config, setConfig] = useState<ConfiguracaoEfdContribuicoes>(CONFIGURACAO_PADRAO);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [competencia, setCompetencia] = useState(mesAnterior());
  const [gerando, setGerando] = useState(false);

  useEffect(() => {
    if (!empresaId) return;
    setCarregando(true);
    obterConfiguracaoEfdContribuicoes(empresaId)
      .then((dados) => {
        if (dados) {
          setConfig({
            uf: dados.uf,
            inscricaoEstadual: dados.inscricaoEstadual,
            indicadorAtividade: dados.indicadorAtividade,
            regimeApuracao: dados.regimeApuracao,
            contabilistaNome: dados.contabilistaNome,
            contabilistaCpf: dados.contabilistaCpf,
            contabilistaCrc: dados.contabilistaCrc,
            codVersaoLeiaute: dados.codVersaoLeiaute,
          });
        }
      })
      .catch((erro: any) => showError(erro.message))
      .finally(() => setCarregando(false));
  }, [empresaId]);

  async function aoSalvar() {
    if (!empresaId) return;
    if (!config.codVersaoLeiaute) {
      showError('Informe o código da versão do leiaute (Tabela 3.1.1, Portal SPED).');
      return;
    }
    setSalvando(true);
    try {
      await salvarConfiguracaoEfdContribuicoes(empresaId, config);
      showSuccess('Configuração do EFD Contribuições salva.');
    } catch (erro: any) {
      showError(erro.message);
    } finally {
      setSalvando(false);
    }
  }

  async function aoGerar() {
    if (!empresaId) return;
    if (!/^\d{4}-\d{2}$/.test(competencia)) {
      showError('Competência inválida.');
      return;
    }
    if (config.regimeApuracao === 'nao_cumulativo') {
      showError('Apuração não-cumulativa (Lucro Real, crédito de compra) ainda não é suportada.');
      return;
    }
    setGerando(true);
    try {
      const blob = await baixarEfdContribuicoes(empresaId, competencia);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `efd-contribuicoes-${competencia}.txt`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (erro: any) {
      showError(erro.message);
    } finally {
      setGerando(false);
    }
  }

  return (
    <LayoutPrincipal>
      <div className="mx-auto max-w-2xl space-y-4">
        <h1 className="text-xl font-semibold text-gray-900">SPED Contribuições (EFD PIS/COFINS)</h1>

        <Card>
          <CardContent className="space-y-4 pt-6">
            <h2 className="text-sm font-semibold uppercase text-gray-500">Dados cadastrais exigidos pelo EFD Contribuições</h2>

            {carregando ? (
              <p className="flex items-center gap-2 text-sm text-gray-500">
                <Loader2 className="h-4 w-4 animate-spin" /> Carregando...
              </p>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>UF</Label>
                    <Select value={config.uf ?? undefined} onValueChange={(valor) => setConfig((c) => ({ ...c, uf: valor }))}>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione..." />
                      </SelectTrigger>
                      <SelectContent>
                        {UFS.map((uf) => (
                          <SelectItem key={uf} value={uf}>
                            {uf}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Inscrição estadual</Label>
                    <Input
                      value={config.inscricaoEstadual ?? ''}
                      onChange={(e) => setConfig((c) => ({ ...c, inscricaoEstadual: e.target.value || null }))}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Atividade</Label>
                    <Select
                      value={config.indicadorAtividade}
                      onValueChange={(valor: ConfiguracaoEfdContribuicoes['indicadorAtividade']) => setConfig((c) => ({ ...c, indicadorAtividade: valor }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ATIVIDADES.map((atividade) => (
                          <SelectItem key={atividade.valor} value={atividade.valor}>
                            {atividade.rotulo}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Regime de apuração</Label>
                    <Select
                      value={config.regimeApuracao}
                      onValueChange={(valor: ConfiguracaoEfdContribuicoes['regimeApuracao']) => setConfig((c) => ({ ...c, regimeApuracao: valor }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cumulativo">Cumulativo (Lucro Presumido)</SelectItem>
                        <SelectItem value="nao_cumulativo">Não-cumulativo (Lucro Real) -- ainda não suportado</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label>Contabilista (nome)</Label>
                    <Input
                      value={config.contabilistaNome ?? ''}
                      onChange={(e) => setConfig((c) => ({ ...c, contabilistaNome: e.target.value || null }))}
                    />
                  </div>
                  <div>
                    <Label>CPF do contabilista</Label>
                    <Input
                      value={config.contabilistaCpf ?? ''}
                      onChange={(e) => setConfig((c) => ({ ...c, contabilistaCpf: e.target.value || null }))}
                    />
                  </div>
                  <div>
                    <Label>CRC</Label>
                    <Input
                      value={config.contabilistaCrc ?? ''}
                      onChange={(e) => setConfig((c) => ({ ...c, contabilistaCrc: e.target.value || null }))}
                    />
                  </div>
                </div>

                <div>
                  <Label>Versão do leiaute</Label>
                  <Select
                    value={config.codVersaoLeiaute}
                    onValueChange={(valor) => setConfig((c) => ({ ...c, codVersaoLeiaute: valor }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione..." />
                    </SelectTrigger>
                    <SelectContent>
                      {VERSOES_LEIAUTE.map((versao) => (
                        <SelectItem key={versao.valor} value={versao.valor}>
                          {versao.rotulo}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <Button onClick={aoSalvar} disabled={salvando}>
                  {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {salvando ? 'Salvando...' : 'Salvar configuração'}
                </Button>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 pt-6">
            <h2 className="text-sm font-semibold uppercase text-gray-500">Gerar arquivo EFD Contribuições</h2>
            <div className="flex items-end gap-4">
              <div>
                <Label>Competência</Label>
                <Input type="month" value={competencia} onChange={(e) => setCompetencia(e.target.value)} className="w-40" />
              </div>
              <Button onClick={aoGerar} disabled={gerando}>
                {gerando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                {gerando ? 'Gerando...' : 'Gerar e baixar'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </LayoutPrincipal>
  );
}
