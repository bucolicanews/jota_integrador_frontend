import { useEffect, useState } from 'react';
import { Loader2, ReceiptText } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import { atualizarBeneficioMei, consultarDividaAtivaMei, gerarDasCodigoBarrasMei, listarHistoricoConsultaDas } from '../servicos/das';
import { obterEmpresa } from '../servicos/empresas';
import { executarComAvisoDeCredito } from '../servicos/creditos';
import { showError, showSuccess } from '../utils/toast';

const mesAtual = () => new Date().toISOString().slice(0, 7).replace('-', '');
const anoAtual = () => String(new Date().getFullYear());
const formatarDataHora = (iso: string) => new Date(iso).toLocaleString('pt-BR');

const ID_SERVICO = { codigoBarras: 'GERARDASCODBARRA22', beneficio: 'ATUBENEFICIO23', dividaAtiva: 'DIVIDAATIVA24' };

/** Ferramentas DAS do MEI (PGMEI) -- código de barras, benefício por período e dívida ativa. Módulo MEI, só aparece pra empresa regime MEI. */
export default function MeiDas() {
  const { empresaId, ehContador, ehPlataforma } = useEmpresaAtiva();
  const podeVerCredito = ehContador || ehPlataforma;
  // Mesmo padrão de Ccmei.tsx -- checagem via GET /empresas/:id (grátis), nunca via uma
  // chamada ao SERPRO só pra descobrir o regime.
  const [naoAplicavel, setNaoAplicavel] = useState(false);
  const [carregandoRegime, setCarregandoRegime] = useState(true);

  useEffect(() => {
    if (!empresaId) return;
    setCarregandoRegime(true);
    obterEmpresa(empresaId)
      .then((empresa: any) => setNaoAplicavel(empresa.regimeTributario !== 'mei'))
      .catch(() => setNaoAplicavel(false))
      .finally(() => setCarregandoRegime(false));
  }, [empresaId]);

  // -- GERARDASCODBARRA22 --
  const [periodoCodBarras, setPeriodoCodBarras] = useState(mesAtual());
  const [gerandoCodBarras, setGerandoCodBarras] = useState(false);
  const [historicoCodBarras, setHistoricoCodBarras] = useState<any[]>([]);

  useEffect(() => {
    if (!empresaId) return;
    listarHistoricoConsultaDas(empresaId, ID_SERVICO.codigoBarras).then(setHistoricoCodBarras).catch(() => setHistoricoCodBarras([]));
  }, [empresaId]);

  async function gerarCodigoBarras() {
    if (!empresaId) return;
    setGerandoCodBarras(true);
    try {
      const { resultado: registro, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => gerarDasCodigoBarrasMei(empresaId, periodoCodBarras));
      setHistoricoCodBarras((atual) => [registro, ...atual]);
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível gerar o DAS');
    } finally {
      setGerandoCodBarras(false);
    }
  }

  // -- ATUBENEFICIO23 --
  const [anoBeneficio, setAnoBeneficio] = useState(anoAtual());
  const [periodosBeneficio, setPeriodosBeneficio] = useState(mesAtual());
  const [indicadorBeneficio, setIndicadorBeneficio] = useState(true);
  const [atualizandoBeneficio, setAtualizandoBeneficio] = useState(false);
  const [historicoBeneficio, setHistoricoBeneficio] = useState<any[]>([]);

  useEffect(() => {
    if (!empresaId) return;
    listarHistoricoConsultaDas(empresaId, ID_SERVICO.beneficio).then(setHistoricoBeneficio).catch(() => setHistoricoBeneficio([]));
  }, [empresaId]);

  async function atualizarBeneficio() {
    if (!empresaId) return;
    const periodos = periodosBeneficio.split(',').map((p) => p.trim()).filter(Boolean);
    if (periodos.length === 0) {
      showError('Informe ao menos um período (AAAAMM, separado por vírgula)');
      return;
    }
    setAtualizandoBeneficio(true);
    try {
      const infoBeneficio = periodos.map((periodoApuracao) => ({ periodoApuracao, indicadorBeneficio }));
      const { resultado: registro, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => atualizarBeneficioMei(empresaId, anoBeneficio, infoBeneficio));
      setHistoricoBeneficio((atual) => [registro, ...atual]);
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível atualizar o benefício');
    } finally {
      setAtualizandoBeneficio(false);
    }
  }

  // -- DIVIDAATIVA24 --
  const [anoDivida, setAnoDivida] = useState(anoAtual());
  const [consultandoDivida, setConsultandoDivida] = useState(false);
  const [historicoDivida, setHistoricoDivida] = useState<any[]>([]);

  useEffect(() => {
    if (!empresaId) return;
    listarHistoricoConsultaDas(empresaId, ID_SERVICO.dividaAtiva).then(setHistoricoDivida).catch(() => setHistoricoDivida([]));
  }, [empresaId]);

  async function consultarDivida() {
    if (!empresaId) return;
    setConsultandoDivida(true);
    try {
      const { resultado: registro, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => consultarDividaAtivaMei(empresaId, anoDivida));
      setHistoricoDivida((atual) => [registro, ...atual]);
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível consultar a dívida ativa');
    } finally {
      setConsultandoDivida(false);
    }
  }

  if (!empresaId) {
    return (
      <LayoutPrincipal>
        <p className="text-sm text-muted-foreground">Selecione uma empresa.</p>
      </LayoutPrincipal>
    );
  }

  return (
    <LayoutPrincipal>
      <h1 className="mb-4 flex items-center text-2xl font-bold md:text-3xl">
        <ReceiptText className="mr-2 h-6 w-6" /> DAS do MEI
      </h1>

      {carregandoRegime ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : naoAplicavel ? (
        <p className="text-sm text-muted-foreground">Este módulo é aplicável apenas a empresas MEI.</p>
      ) : (
      <Tabs defaultValue="codigo-barras" className="w-full">
        <TabsList className="flex h-auto w-full flex-col items-center gap-1.5 sm:flex-row sm:flex-wrap sm:justify-start">
          <TabsTrigger value="codigo-barras" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
            Código de barras
          </TabsTrigger>
          <TabsTrigger value="beneficio" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
            Benefício
          </TabsTrigger>
          <TabsTrigger value="divida-ativa" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
            Dívida Ativa
          </TabsTrigger>
        </TabsList>

        <TabsContent value="codigo-barras">
          <Card className="mt-4 max-w-2xl">
            <CardContent className="space-y-3 p-6">
              <p className="text-sm text-muted-foreground">
                Gera o DAS do MEI só com código de barras (sem PDF) -- sempre consulta o SERPRO de novo, nunca cacheado.
              </p>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:gap-2">
                <div>
                  <Label htmlFor="periodo-cod-barras">Período (AAAAMM)</Label>
                  <Input id="periodo-cod-barras" value={periodoCodBarras} onChange={(e) => setPeriodoCodBarras(e.target.value)} className="w-32" />
                </div>
                <Button onClick={gerarCodigoBarras} disabled={gerandoCodBarras} className="w-full sm:w-auto">
                  {gerandoCodBarras ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Gerar
                </Button>
              </div>
              {historicoCodBarras.length > 0 && (
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-medium text-muted-foreground">Já gerados</p>
                  {historicoCodBarras.map((item) => (
                    <div key={item.id} className="min-w-0 space-y-1 rounded-md border p-3 text-sm">
                      <p className="text-xs text-muted-foreground">{formatarDataHora(item.criadoEm)}</p>
                      <p><span className="font-medium">Vencimento:</span> {item.resultado.dataVencimento ?? '-'}</p>
                      <p><span className="font-medium">Valor total:</span> {item.resultado.valorTotal ?? '-'}</p>
                      <p className="break-all font-mono text-xs">{(item.resultado.codigoDeBarras ?? []).join(' ')}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="beneficio">
          <Card className="mt-4 max-w-2xl">
            <CardContent className="space-y-3 p-6">
              <p className="text-sm text-muted-foreground">Atualiza o indicador de benefício (ex: salário-maternidade) do MEI por período.</p>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:gap-2">
                <div>
                  <Label htmlFor="ano-beneficio">Ano</Label>
                  <Input id="ano-beneficio" value={anoBeneficio} onChange={(e) => setAnoBeneficio(e.target.value)} className="w-24" />
                </div>
                <div className="min-w-0 flex-1 sm:flex-none">
                  <Label htmlFor="periodos-beneficio">Períodos (AAAAMM, separados por vírgula)</Label>
                  <Input id="periodos-beneficio" value={periodosBeneficio} onChange={(e) => setPeriodosBeneficio(e.target.value)} className="w-full sm:w-56" />
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={indicadorBeneficio} onChange={(e) => setIndicadorBeneficio(e.target.checked)} />
                  Com benefício
                </label>
                <Button onClick={atualizarBeneficio} disabled={atualizandoBeneficio} className="w-full sm:w-auto">
                  {atualizandoBeneficio ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Atualizar
                </Button>
              </div>
              {historicoBeneficio.length > 0 && (
                <div className="space-y-3 pt-2">
                  <p className="text-xs font-medium text-muted-foreground">Já atualizados</p>
                  {historicoBeneficio.map((item) => (
                    <div key={item.id} className="space-y-2 rounded-md border p-3">
                      <p className="text-xs text-muted-foreground">{formatarDataHora(item.criadoEm)} -- ano {item.resultado.anoCalendario}</p>
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Período</TableHead>
                              <TableHead>Benefício</TableHead>
                              <TableHead>Período agrupado</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {(item.resultado.resultados ?? []).map((linha: any, i: number) => (
                              <TableRow key={i}>
                                <TableCell>{linha.periodoApuracaoOriginal}</TableCell>
                                <TableCell>{linha.indicadorBeneficio ? 'Sim' : 'Não'}</TableCell>
                                <TableCell>{linha.periodoApuracaoAgrupado ?? '-'}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="divida-ativa">
          <Card className="mt-4 max-w-2xl">
            <CardContent className="space-y-3 p-6">
              <p className="text-sm text-muted-foreground">Consulta a dívida ativa do MEI por ano-calendário.</p>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:gap-2">
                <div>
                  <Label htmlFor="ano-divida">Ano</Label>
                  <Input id="ano-divida" value={anoDivida} onChange={(e) => setAnoDivida(e.target.value)} className="w-24" />
                </div>
                <Button onClick={consultarDivida} disabled={consultandoDivida} className="w-full sm:w-auto">
                  {consultandoDivida ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Consultar
                </Button>
              </div>
              {historicoDivida.length > 0 && (
                <div className="space-y-3 pt-2">
                  <p className="text-xs font-medium text-muted-foreground">Já consultados</p>
                  {historicoDivida.map((item) => (
                    <div key={item.id} className="space-y-2 rounded-md border p-3">
                      <p className="text-xs text-muted-foreground">{formatarDataHora(item.criadoEm)} -- ano {item.resultado.anoCalendario}</p>
                      {(item.resultado.debitos ?? []).length === 0 ? (
                        <p className="text-sm text-muted-foreground">Nenhuma dívida ativa encontrada.</p>
                      ) : (
                        <div className="overflow-x-auto">
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Período</TableHead>
                                <TableHead>Tributo</TableHead>
                                <TableHead>Valor</TableHead>
                                <TableHead>Ente</TableHead>
                                <TableHead>Situação</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {item.resultado.debitos.map((linha: any, i: number) => (
                                <TableRow key={i}>
                                  <TableCell>{linha.periodoApuracao}</TableCell>
                                  <TableCell>{linha.tributo}</TableCell>
                                  <TableCell>{linha.valor}</TableCell>
                                  <TableCell>{linha.enteFederado}</TableCell>
                                  <TableCell>{linha.situacaoDebito}</TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      )}
    </LayoutPrincipal>
  );
}
