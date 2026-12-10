import { useEffect, useState } from 'react';
import { HandCoins, Loader2 } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import { obterEmpresa } from '../servicos/empresas';
import {
  consultarDetalhePagamentoParcelaMei,
  consultarParcelamentoMei,
  gerarDasParcelamentoMei,
  IDS_SERVICO_PARCELAMENTO_MEI,
  listarHistoricoConsultaDas,
  listarParcelasParaGerarMei,
  listarPedidosParcelamentoMei,
  PROGRAMAS_PARCELAMENTO_MEI,
} from '../servicos/das';
import { executarComAvisoDeCredito } from '../servicos/creditos';
import { showError, showSuccess } from '../utils/toast';

const mesAtual = () => new Date().toISOString().slice(0, 7).replace('-', '');

/** Parcelamento de dívidas do MEI (PARCMEI/PARCMEI-ESP/PERTMEI/RELPMEI) -- módulo MEI. */
export default function MeiParcelamento() {
  const { empresaId, ehContador, ehPlataforma } = useEmpresaAtiva();
  const podeVerCredito = ehContador || ehPlataforma;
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

  const [programaParcelamento, setProgramaParcelamento] = useState('PARCMEI');
  const [listandoPedidos, setListandoPedidos] = useState(false);
  const [historicoPedidos, setHistoricoPedidos] = useState<any[]>([]);
  const [listandoParcelas, setListandoParcelas] = useState(false);
  const [historicoParcelas, setHistoricoParcelas] = useState<any[]>([]);
  const [numeroParcelamentoConsulta, setNumeroParcelamentoConsulta] = useState('');
  const [consultandoParcelamento, setConsultandoParcelamento] = useState(false);
  const [historicoConsultaParcelamento, setHistoricoConsultaParcelamento] = useState<any[]>([]);
  const [numeroParcelamentoDetalhe, setNumeroParcelamentoDetalhe] = useState('');
  const [anoMesParcelaDetalhe, setAnoMesParcelaDetalhe] = useState(mesAtual());
  const [consultandoDetalhe, setConsultandoDetalhe] = useState(false);
  const [historicoDetalhe, setHistoricoDetalhe] = useState<any[]>([]);
  const [parcelaParaEmitir, setParcelaParaEmitir] = useState(mesAtual());
  const [gerandoDasParcelamento, setGerandoDasParcelamento] = useState(false);
  const [historicoGerarDas, setHistoricoGerarDas] = useState<any[]>([]);

  const idsServicoPrograma = (IDS_SERVICO_PARCELAMENTO_MEI as any)[programaParcelamento];

  useEffect(() => {
    if (!empresaId) return;
    listarHistoricoConsultaDas(empresaId, idsServicoPrograma.pedidosParc).then(setHistoricoPedidos).catch(() => setHistoricoPedidos([]));
    listarHistoricoConsultaDas(empresaId, idsServicoPrograma.parcelasParaGerar).then(setHistoricoParcelas).catch(() => setHistoricoParcelas([]));
    listarHistoricoConsultaDas(empresaId, idsServicoPrograma.obterParc).then(setHistoricoConsultaParcelamento).catch(() => setHistoricoConsultaParcelamento([]));
    listarHistoricoConsultaDas(empresaId, idsServicoPrograma.detPagtoParc).then(setHistoricoDetalhe).catch(() => setHistoricoDetalhe([]));
    listarHistoricoConsultaDas(empresaId, idsServicoPrograma.gerarDas).then(setHistoricoGerarDas).catch(() => setHistoricoGerarDas([]));
  }, [empresaId, programaParcelamento]);

  async function listarPedidos() {
    if (!empresaId) return;
    setListandoPedidos(true);
    try {
      const { resultado: registro } = await executarComAvisoDeCredito(empresaId, () => listarPedidosParcelamentoMei(empresaId, programaParcelamento));
      setHistoricoPedidos((atual) => [registro, ...atual]);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível listar os pedidos de parcelamento');
    } finally {
      setListandoPedidos(false);
    }
  }

  async function listarParcelas() {
    if (!empresaId) return;
    setListandoParcelas(true);
    try {
      const { resultado: registro } = await executarComAvisoDeCredito(empresaId, () => listarParcelasParaGerarMei(empresaId, programaParcelamento));
      setHistoricoParcelas((atual) => [registro, ...atual]);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível listar as parcelas disponíveis');
    } finally {
      setListandoParcelas(false);
    }
  }

  async function consultarParcelamento() {
    if (!empresaId || !numeroParcelamentoConsulta) return;
    setConsultandoParcelamento(true);
    try {
      const { resultado: registro } = await executarComAvisoDeCredito(empresaId, () => consultarParcelamentoMei(empresaId, programaParcelamento, numeroParcelamentoConsulta));
      setHistoricoConsultaParcelamento((atual) => [registro, ...atual]);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível consultar o parcelamento');
    } finally {
      setConsultandoParcelamento(false);
    }
  }

  async function consultarDetalhe() {
    if (!empresaId || !numeroParcelamentoDetalhe) return;
    setConsultandoDetalhe(true);
    try {
      const { resultado: registro } = await executarComAvisoDeCredito(empresaId, () =>
        consultarDetalhePagamentoParcelaMei(empresaId, programaParcelamento, numeroParcelamentoDetalhe, anoMesParcelaDetalhe),
      );
      setHistoricoDetalhe((atual) => [registro, ...atual]);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível consultar o detalhe de pagamento');
    } finally {
      setConsultandoDetalhe(false);
    }
  }

  async function gerarDasParcelamento() {
    if (!empresaId) return;
    setGerandoDasParcelamento(true);
    try {
      const { resultado: registro, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => gerarDasParcelamentoMei(empresaId, programaParcelamento, parcelaParaEmitir));
      setHistoricoGerarDas((atual) => [registro, ...atual]);
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível gerar o DAS da parcela');
    } finally {
      setGerandoDasParcelamento(false);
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
        <HandCoins className="mr-2 h-6 w-6" /> Parcelamento MEI
      </h1>

      {carregandoRegime ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : naoAplicavel ? (
        <p className="text-sm text-muted-foreground">Este módulo é aplicável apenas a empresas MEI.</p>
      ) : (
      <div className="max-w-2xl space-y-4">
        <div>
          <Label htmlFor="programa-parcelamento">Programa</Label>
          <Select value={programaParcelamento} onValueChange={setProgramaParcelamento}>
            <SelectTrigger id="programa-parcelamento" className="w-full sm:w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PROGRAMAS_PARCELAMENTO_MEI.map((p) => (
                <SelectItem key={p} value={p}>{p}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Tabs defaultValue="pedidos" className="w-full">
          <TabsList className="flex h-auto w-full flex-col items-center gap-1.5 sm:flex-row sm:flex-wrap sm:justify-start">
            <TabsTrigger value="pedidos" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
              Pedidos de parcelamento
            </TabsTrigger>
            <TabsTrigger value="parcelas" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
              Parcelas disponíveis
            </TabsTrigger>
            <TabsTrigger value="consultar" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
              Consultar parcelamento
            </TabsTrigger>
            <TabsTrigger value="detalhe" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
              Detalhe de pagamento
            </TabsTrigger>
            <TabsTrigger value="emitir" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
              Emitir DAS
            </TabsTrigger>
          </TabsList>

          <TabsContent value="pedidos">
            <Card className="mt-4">
              <CardContent className="space-y-2 p-4">
                <p className="text-sm font-medium">Pedidos de parcelamento</p>
                <Button size="sm" onClick={listarPedidos} disabled={listandoPedidos} className="w-full sm:w-auto">
                  {listandoPedidos ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Listar
                </Button>
                {historicoPedidos.length > 0 && (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader><TableRow><TableHead>Número</TableHead><TableHead>Situação</TableHead><TableHead>Data do pedido</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {historicoPedidos.flatMap((item) => (item.resultado.pedidos ?? []).map((p: any, i: number) => (
                          <TableRow key={`${item.id}-${i}`}>
                            <TableCell>{p.numero}</TableCell>
                            <TableCell>{p.situacao}</TableCell>
                            <TableCell>{p.dataDoPedido}</TableCell>
                          </TableRow>
                        )))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="parcelas">
            <Card className="mt-4">
              <CardContent className="space-y-2 p-4">
                <p className="text-sm font-medium">Parcelas disponíveis pra gerar</p>
                <Button size="sm" onClick={listarParcelas} disabled={listandoParcelas} className="w-full sm:w-auto">
                  {listandoParcelas ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Listar
                </Button>
                {historicoParcelas.length > 0 && (
                  <div className="flex flex-wrap gap-2 text-sm">
                    {historicoParcelas.flatMap((item) => (item.resultado.parcelas ?? []).map((p: any, i: number) => (
                      <span key={`${item.id}-${i}`} className="rounded border px-2 py-1">{p.parcela}: {p.valor}</span>
                    )))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="consultar">
            <Card className="mt-4">
              <CardContent className="space-y-2 p-4">
                <p className="text-sm font-medium">Consultar parcelamento</p>
                <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:gap-2">
                  <Input placeholder="Número do parcelamento" value={numeroParcelamentoConsulta} onChange={(e) => setNumeroParcelamentoConsulta(e.target.value)} className="min-w-0 flex-1 sm:w-48 sm:flex-none" />
                  <Button size="sm" onClick={consultarParcelamento} disabled={consultandoParcelamento || !numeroParcelamentoConsulta} className="w-full sm:w-auto">
                    {consultandoParcelamento ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Consultar
                  </Button>
                </div>
                {historicoConsultaParcelamento.map((item) => (
                  <pre key={item.id} className="overflow-x-auto rounded bg-muted p-2 text-xs">{JSON.stringify(item.resultado.parcelamento, null, 2)}</pre>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="detalhe">
            <Card className="mt-4">
              <CardContent className="space-y-2 p-4">
                <p className="text-sm font-medium">Detalhe de pagamento de uma parcela</p>
                <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:gap-2">
                  <Input placeholder="Número do parcelamento" value={numeroParcelamentoDetalhe} onChange={(e) => setNumeroParcelamentoDetalhe(e.target.value)} className="min-w-0 flex-1 sm:w-48 sm:flex-none" />
                  <Input placeholder="AAAAMM" value={anoMesParcelaDetalhe} onChange={(e) => setAnoMesParcelaDetalhe(e.target.value)} className="w-28" />
                  <Button size="sm" onClick={consultarDetalhe} disabled={consultandoDetalhe || !numeroParcelamentoDetalhe} className="w-full sm:w-auto">
                    {consultandoDetalhe ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Consultar
                  </Button>
                </div>
                {historicoDetalhe.map((item) => (
                  <pre key={item.id} className="overflow-x-auto rounded bg-muted p-2 text-xs">{JSON.stringify(item.resultado.detalhe, null, 2)}</pre>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="emitir">
            <Card className="mt-4">
              <CardContent className="space-y-2 p-4">
                <p className="text-sm font-medium">Emitir DAS de uma parcela</p>
                <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:gap-2">
                  <Input placeholder="AAAAMM" value={parcelaParaEmitir} onChange={(e) => setParcelaParaEmitir(e.target.value)} className="w-28" />
                  <Button size="sm" onClick={gerarDasParcelamento} disabled={gerandoDasParcelamento} className="w-full sm:w-auto">
                    {gerandoDasParcelamento ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Emitir
                  </Button>
                </div>
                {historicoGerarDas.length > 0 && (
                  <div className="space-y-2">
                    {historicoGerarDas.map((item) => (
                      <div key={item.id} className="flex flex-col gap-2 rounded-md border p-2 text-sm sm:flex-row sm:items-center sm:justify-between">
                        <span>Parcela {item.resultado.parcelaParaEmitir}</span>
                        {item.resultado.documentoUrl && <Button size="sm" variant="outline" onClick={() => window.open(item.resultado.documentoUrl, '_blank', 'noopener,noreferrer')}>Ver PDF</Button>}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
      )}
    </LayoutPrincipal>
  );
}
