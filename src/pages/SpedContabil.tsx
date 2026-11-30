import { useEffect, useState } from 'react';
import { Download, Loader2, Save } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import { baixarEcd, obterConfiguracaoEcd, salvarConfiguracaoEcd } from '../servicos/spedContabil';
import { showError, showSuccess } from '../utils/toast';

const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG',
  'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

const TIPOS_ESCRITURACAO = [
  { valor: 'completa', rotulo: 'Completa (com Balanço e DRE)' },
  { valor: 'sem_demonstracoes', rotulo: 'Sem demonstrações contábeis' },
  { valor: 'com_recibo', rotulo: 'Com recibo de entrega anterior' },
];

interface ConfiguracaoEcd {
  uf: string | null;
  inscricaoEstadual: string | null;
  nire: string | null;
  naturezaJuridica: string | null;
  indicadorGrandePorte: 'S' | 'N';
  dataAbertura: string | null;
  dataEncerramentoExercicioSocial: string;
  tipoEscrituracao: 'completa' | 'sem_demonstracoes' | 'com_recibo';
}

const CONFIGURACAO_PADRAO: ConfiguracaoEcd = {
  uf: null,
  inscricaoEstadual: null,
  nire: null,
  naturezaJuridica: null,
  indicadorGrandePorte: 'N',
  dataAbertura: null,
  dataEncerramentoExercicioSocial: '12-31',
  tipoEscrituracao: 'completa',
};

export default function SpedContabil() {
  const { empresaId } = useEmpresaAtiva();
  const [config, setConfig] = useState<ConfiguracaoEcd>(CONFIGURACAO_PADRAO);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [ano, setAno] = useState(String(new Date().getFullYear() - 1));
  const [gerando, setGerando] = useState(false);

  useEffect(() => {
    if (!empresaId) return;
    setCarregando(true);
    obterConfiguracaoEcd(empresaId)
      .then((dados) => {
        if (dados) {
          setConfig({
            uf: dados.uf,
            inscricaoEstadual: dados.inscricaoEstadual,
            nire: dados.nire,
            naturezaJuridica: dados.naturezaJuridica,
            indicadorGrandePorte: dados.indicadorGrandePorte,
            dataAbertura: dados.dataAbertura,
            dataEncerramentoExercicioSocial: dados.dataEncerramentoExercicioSocial,
            tipoEscrituracao: dados.tipoEscrituracao,
          });
        }
      })
      .catch((erro: any) => showError(erro.message))
      .finally(() => setCarregando(false));
  }, [empresaId]);

  async function aoSalvar() {
    if (!empresaId) return;
    setSalvando(true);
    try {
      await salvarConfiguracaoEcd(empresaId, config);
      showSuccess('Configuração do ECD salva.');
    } catch (erro: any) {
      showError(erro.message);
    } finally {
      setSalvando(false);
    }
  }

  async function aoGerar() {
    if (!empresaId) return;
    const anoNumero = Number(ano);
    if (!Number.isInteger(anoNumero) || anoNumero < 2000 || anoNumero > 2100) {
      showError('Ano inválido.');
      return;
    }
    setGerando(true);
    try {
      const blob = await baixarEcd(empresaId, anoNumero);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `ecd-${anoNumero}.txt`;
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
        <h1 className="text-xl font-semibold text-gray-900">SPED Contábil (ECD)</h1>

        <Card>
          <CardContent className="space-y-4 pt-6">
            <h2 className="text-sm font-semibold uppercase text-gray-500">Dados cadastrais exigidos pelo ECD</h2>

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
                    <Label>NIRE</Label>
                    <Input
                      value={config.nire ?? ''}
                      onChange={(e) => setConfig((c) => ({ ...c, nire: e.target.value || null }))}
                      placeholder="Em branco se não registrada na Junta Comercial"
                    />
                  </div>
                  <div>
                    <Label>Natureza jurídica (código RFB)</Label>
                    <Input
                      value={config.naturezaJuridica ?? ''}
                      onChange={(e) => setConfig((c) => ({ ...c, naturezaJuridica: e.target.value || null }))}
                      placeholder="Ex: 206-2"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Porte</Label>
                    <Select
                      value={config.indicadorGrandePorte}
                      onValueChange={(valor: 'S' | 'N') => setConfig((c) => ({ ...c, indicadorGrandePorte: valor }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="N">Não é grande porte</SelectItem>
                        <SelectItem value="S">Grande porte (Lei 11.638)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Data de abertura</Label>
                    <Input
                      type="date"
                      value={config.dataAbertura ?? ''}
                      onChange={(e) => setConfig((c) => ({ ...c, dataAbertura: e.target.value || null }))}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Encerramento do exercício social (MM-DD)</Label>
                    <Input
                      value={config.dataEncerramentoExercicioSocial}
                      onChange={(e) => setConfig((c) => ({ ...c, dataEncerramentoExercicioSocial: e.target.value }))}
                      placeholder="12-31"
                    />
                  </div>
                  <div>
                    <Label>Tipo de escrituração</Label>
                    <Select
                      value={config.tipoEscrituracao}
                      onValueChange={(valor: ConfiguracaoEcd['tipoEscrituracao']) => setConfig((c) => ({ ...c, tipoEscrituracao: valor }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TIPOS_ESCRITURACAO.map((tipo) => (
                          <SelectItem key={tipo.valor} value={tipo.valor}>
                            {tipo.rotulo}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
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
            <h2 className="text-sm font-semibold uppercase text-gray-500">Gerar arquivo ECD</h2>
            <div className="flex items-end gap-4">
              <div>
                <Label>Ano-calendário</Label>
                <Input type="number" value={ano} onChange={(e) => setAno(e.target.value)} className="w-28" />
              </div>
              <Button onClick={aoGerar} disabled={gerando}>
                {gerando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                {gerando ? 'Gerando...' : 'Gerar e baixar ECD'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </LayoutPrincipal>
  );
}
