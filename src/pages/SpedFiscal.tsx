import { useEffect, useState } from 'react';
import { Download, Loader2, Save } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import { baixarEfdIcmsIpi, obterConfiguracaoEfdIcmsIpi, salvarConfiguracaoEfdIcmsIpi } from '../servicos/efdIcmsIpi';
import { showError, showSuccess } from '../utils/toast';

const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG',
  'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

// Tabela de Versão do Leiaute (registro 0000 campo COD_VER) -- códigos e vigências
// confirmados contra as Notas Técnicas oficiais em sped.rfb.gov.br.
const VERSOES_LEIAUTE = [
  { valor: '018', rotulo: '018 -- NT 2023.001 (vigorou 2024)' },
  { valor: '019', rotulo: '019 -- NT 2024.001 (vigorou 2025)' },
  { valor: '020', rotulo: '020 -- NT 2025.001 (vigente em 2026)' },
  { valor: '021', rotulo: '021 -- NT 2026.001 (vigora a partir de jan/2027)' },
];

function mesAnterior(): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return d.toISOString().slice(0, 7);
}

interface ConfiguracaoEfdIcmsIpi {
  uf: string | null;
  inscricaoEstadual: string | null;
  indicadorAtividade: '0' | '1';
  indicadorPerfil: 'A' | 'B' | 'C';
  codVersaoLeiaute: string;
}

const CONFIGURACAO_PADRAO: ConfiguracaoEfdIcmsIpi = {
  uf: null,
  inscricaoEstadual: null,
  indicadorAtividade: '1',
  indicadorPerfil: 'A',
  codVersaoLeiaute: '020',
};

export default function SpedFiscal() {
  const { empresaId } = useEmpresaAtiva();
  const [config, setConfig] = useState<ConfiguracaoEfdIcmsIpi>(CONFIGURACAO_PADRAO);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [competencia, setCompetencia] = useState(mesAnterior());
  const [gerando, setGerando] = useState(false);

  useEffect(() => {
    if (!empresaId) return;
    setCarregando(true);
    obterConfiguracaoEfdIcmsIpi(empresaId)
      .then((dados) => {
        if (dados) {
          setConfig({
            uf: dados.uf,
            inscricaoEstadual: dados.inscricaoEstadual,
            indicadorAtividade: dados.indicadorAtividade,
            indicadorPerfil: dados.indicadorPerfil,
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
      showError('Informe o código da versão do leiaute (Tabela de Versão do Leiaute, Portal SPED).');
      return;
    }
    setSalvando(true);
    try {
      await salvarConfiguracaoEfdIcmsIpi(empresaId, config);
      showSuccess('Configuração do SPED Fiscal salva.');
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
    setGerando(true);
    try {
      const blob = await baixarEfdIcmsIpi(empresaId, competencia);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `efd-icms-ipi-${competencia}.txt`;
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
        <h1 className="text-xl font-semibold text-gray-900">SPED Fiscal (EFD ICMS/IPI)</h1>

        <Card>
          <CardContent className="space-y-4 pt-6">
            <h2 className="text-sm font-semibold uppercase text-gray-500">Dados cadastrais exigidos pelo EFD ICMS/IPI</h2>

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
                      onValueChange={(valor: '0' | '1') => setConfig((c) => ({ ...c, indicadorAtividade: valor }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">Outros (comércio/serviço)</SelectItem>
                        <SelectItem value="0">Industrial ou equiparado a industrial</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Perfil de apresentação</Label>
                    <Select
                      value={config.indicadorPerfil}
                      onValueChange={(valor: 'A' | 'B' | 'C') => setConfig((c) => ({ ...c, indicadorPerfil: valor }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="A">Perfil A</SelectItem>
                        <SelectItem value="B">Perfil B</SelectItem>
                        <SelectItem value="C">Perfil C</SelectItem>
                      </SelectContent>
                    </Select>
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
            <h2 className="text-sm font-semibold uppercase text-gray-500">Gerar arquivo EFD ICMS/IPI</h2>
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
