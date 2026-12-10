import { useEffect, useState } from 'react';
import { AlertTriangle, FileSignature, Loader2 } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import {
  CATEGORIAS_DCTFWEB,
  CATEGORIAS_DCTFWEB_SEM_MES,
  ID_SERVICO_DCTFWEB,
  consultarDeclaracaoCompletaDctfweb,
  consultarReciboDctfweb,
  consultarXmlDeclaracaoDctfweb,
  gerarGuiaDctfweb,
  listarHistoricoConsultaDas,
  transmitirDeclaracaoDctfweb,
} from '../servicos/das';
import { executarComAvisoDeCredito } from '../servicos/creditos';
import { showError, showSuccess } from '../utils/toast';

const anoAtual = () => String(new Date().getFullYear());
const formatarDataHora = (iso: string) => new Date(iso).toLocaleString('pt-BR');

/** Lista de resultados já salvos (histórico) -- cada `campos[].campo` que existir em `item.resultado` ganha um botão "abrir em nova aba". Mesmo padrão de DefisDeclaracaoAnual.tsx. */
function ListaHistoricoDctfweb({ itens, campos }: { itens: any[]; campos: { campo: string; rotulo: string }[] }) {
  if (itens.length === 0) return null;
  return (
    <div className="space-y-2 pt-2">
      <p className="text-xs font-medium text-muted-foreground">Já consultado(s)/transmitido(s)</p>
      {itens.map((item) => (
        <div key={item.id} className="flex flex-col gap-2 rounded-md border p-2 text-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="break-words">
              {item.resultado.anoPA}/{item.resultado.mesPA ?? '13º'} -- categoria {item.resultado.categoria}
              {item.resultado.numeroRecibo ? ` -- recibo ${item.resultado.numeroRecibo}` : ''}
            </p>
            <p className="text-xs text-muted-foreground">{formatarDataHora(item.criadoEm)}</p>
          </div>
          <div className="flex gap-2">
            {campos.map(
              ({ campo, rotulo }) =>
                item.resultado[campo] && (
                  <Button key={campo} size="sm" variant="outline" onClick={() => window.open(item.resultado[campo], '_blank', 'noopener,noreferrer')}>
                    {rotulo}
                  </Button>
                ),
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * DCTFWEB (declaração de débitos federais previdenciários -- INSS/FGTS/outras entidades,
 * aplicável a qualquer regime tributário, diferente de DEFIS/DASN-SIMEI que são exclusivos
 * do Simples Nacional) -- 5 abas, 1 por idServico. "Transmitir" é a única ação irreversível
 * (assina o XML com o certificado da empresa no backend e transmite pra Receita Federal).
 */
export default function DctfwebDeclaracao() {
  const { empresaId, ehContador, ehPlataforma } = useEmpresaAtiva();
  const podeVerCredito = ehContador || ehPlataforma;

  const [categoria, setCategoria] = useState('40');
  const [anoPA, setAnoPA] = useState(anoAtual());
  const [mesPA, setMesPA] = useState('01');
  const semMes = CATEGORIAS_DCTFWEB_SEM_MES.includes(Number(categoria));

  const [diaPA, setDiaPA] = useState('');
  const [cnoAfericao, setCnoAfericao] = useState('');
  const [numeroReciboEntrega, setNumeroReciboEntrega] = useState('');
  const [numProcReclamatoria, setNumProcReclamatoria] = useState('');

  const [gerandoGuia, setGerandoGuia] = useState(false);
  const [historicoGuia, setHistoricoGuia] = useState<any[]>([]);
  const [consultandoRecibo, setConsultandoRecibo] = useState(false);
  const [historicoRecibo, setHistoricoRecibo] = useState<any[]>([]);
  const [consultandoCompleta, setConsultandoCompleta] = useState(false);
  const [historicoCompleta, setHistoricoCompleta] = useState<any[]>([]);
  const [consultandoXml, setConsultandoXml] = useState(false);
  const [historicoXml, setHistoricoXml] = useState<any[]>([]);

  const [dialogTransmitirAberto, setDialogTransmitirAberto] = useState(false);
  const [confirmacaoAno, setConfirmacaoAno] = useState('');
  const [transmitindo, setTransmitindo] = useState(false);
  const [historicoTransmissao, setHistoricoTransmissao] = useState<any[]>([]);

  useEffect(() => {
    if (!empresaId) return;
    listarHistoricoConsultaDas(empresaId, ID_SERVICO_DCTFWEB.guia).then(setHistoricoGuia).catch(() => setHistoricoGuia([]));
    listarHistoricoConsultaDas(empresaId, ID_SERVICO_DCTFWEB.recibo).then(setHistoricoRecibo).catch(() => setHistoricoRecibo([]));
    listarHistoricoConsultaDas(empresaId, ID_SERVICO_DCTFWEB.declaracaoCompleta).then(setHistoricoCompleta).catch(() => setHistoricoCompleta([]));
    listarHistoricoConsultaDas(empresaId, ID_SERVICO_DCTFWEB.xmlDeclaracao).then(setHistoricoXml).catch(() => setHistoricoXml([]));
    listarHistoricoConsultaDas(empresaId, ID_SERVICO_DCTFWEB.transmitir).then(setHistoricoTransmissao).catch(() => setHistoricoTransmissao([]));
  }, [empresaId]);

  function dadosPeriodo(incluirOpcionais: boolean) {
    const dados: Record<string, any> = { categoria: Number(categoria), anoPA };
    if (!semMes) dados.mesPA = mesPA;
    if (incluirOpcionais) {
      if (diaPA) dados.diaPA = diaPA;
      if (cnoAfericao) dados.cnoAfericao = cnoAfericao;
      if (numeroReciboEntrega) dados.numeroReciboEntrega = numeroReciboEntrega;
      if (numProcReclamatoria) dados.numProcReclamatoria = numProcReclamatoria;
    }
    return dados;
  }

  async function gerarGuia() {
    if (!empresaId) return;
    setGerandoGuia(true);
    try {
      const { resultado: registro, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => gerarGuiaDctfweb(empresaId, dadosPeriodo(false)));
      setHistoricoGuia((atual) => [registro, ...atual]);
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível gerar a guia');
    } finally {
      setGerandoGuia(false);
    }
  }

  async function consultarRecibo() {
    if (!empresaId) return;
    setConsultandoRecibo(true);
    try {
      const { resultado: registro, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => consultarReciboDctfweb(empresaId, dadosPeriodo(true)));
      setHistoricoRecibo((atual) => [registro, ...atual]);
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível consultar o recibo');
    } finally {
      setConsultandoRecibo(false);
    }
  }

  async function consultarCompleta() {
    if (!empresaId) return;
    setConsultandoCompleta(true);
    try {
      const { resultado: registro, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => consultarDeclaracaoCompletaDctfweb(empresaId, dadosPeriodo(true)));
      setHistoricoCompleta((atual) => [registro, ...atual]);
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível consultar a declaração completa');
    } finally {
      setConsultandoCompleta(false);
    }
  }

  async function consultarXml() {
    if (!empresaId) return;
    setConsultandoXml(true);
    try {
      const { resultado: registro, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => consultarXmlDeclaracaoDctfweb(empresaId, dadosPeriodo(false)));
      setHistoricoXml((atual) => [registro, ...atual]);
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível consultar o XML');
    } finally {
      setConsultandoXml(false);
    }
  }

  async function confirmarTransmissao() {
    if (!empresaId) return;
    setTransmitindo(true);
    try {
      const { resultado: registro, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => transmitirDeclaracaoDctfweb(empresaId, dadosPeriodo(false)));
      setHistoricoTransmissao((atual) => [registro, ...atual]);
      setDialogTransmitirAberto(false);
      showSuccess('Declaração DCTFWEB transmitida pro SERPRO.');
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível transmitir a declaração');
    } finally {
      setTransmitindo(false);
    }
  }

  if (!empresaId) {
    return (
      <LayoutPrincipal>
        <p className="text-sm text-muted-foreground">Selecione uma empresa.</p>
      </LayoutPrincipal>
    );
  }

  const campoPeriodo = (
    <div className="grid grid-cols-2 gap-2 sm:max-w-md sm:grid-cols-3">
      <div>
        <Label>Categoria</Label>
        <Select value={categoria} onValueChange={setCategoria}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CATEGORIAS_DCTFWEB.map((c) => (
              <SelectItem key={c.valor} value={String(c.valor)}>
                {c.rotulo}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label>Ano (AAAA)</Label>
        <Input value={anoPA} onChange={(e) => setAnoPA(e.target.value)} />
      </div>
      {!semMes && (
        <div>
          <Label>Mês (MM)</Label>
          <Input value={mesPA} onChange={(e) => setMesPA(e.target.value)} />
        </div>
      )}
    </div>
  );

  const campoOpcionais = (
    <div className="grid grid-cols-2 gap-2 sm:max-w-2xl sm:grid-cols-4">
      <div>
        <Label className="text-xs">Dia (opcional)</Label>
        <Input value={diaPA} onChange={(e) => setDiaPA(e.target.value)} />
      </div>
      <div>
        <Label className="text-xs">CNO aferição</Label>
        <Input value={cnoAfericao} onChange={(e) => setCnoAfericao(e.target.value)} />
      </div>
      <div>
        <Label className="text-xs">Nº recibo entrega</Label>
        <Input value={numeroReciboEntrega} onChange={(e) => setNumeroReciboEntrega(e.target.value)} />
      </div>
      <div>
        <Label className="text-xs">Nº proc. reclamatória</Label>
        <Input value={numProcReclamatoria} onChange={(e) => setNumProcReclamatoria(e.target.value)} />
      </div>
    </div>
  );

  return (
    <LayoutPrincipal>
      <h1 className="mb-4 flex items-center text-2xl font-bold md:text-3xl">
        <FileSignature className="mr-2 h-6 w-6" /> DCTFWEB
      </h1>
      <p className="mb-4 max-w-2xl text-sm text-muted-foreground">
        Declaração de débitos federais previdenciários (INSS/FGTS/outras entidades) -- aplicável a qualquer regime tributário, não só Simples Nacional.
      </p>

      <Tabs defaultValue="guia" className="w-full">
        <TabsList className="flex h-auto w-full flex-col items-center gap-1.5 sm:flex-row sm:flex-wrap sm:justify-start">
          <TabsTrigger value="guia" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
            Gerar Guia (DARF)
          </TabsTrigger>
          <TabsTrigger value="recibo" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
            Consultar Recibo
          </TabsTrigger>
          <TabsTrigger value="completa" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
            Declaração Completa
          </TabsTrigger>
          <TabsTrigger value="xml" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
            XML da Declaração
          </TabsTrigger>
          <TabsTrigger value="transmitir" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
            Transmitir Declaração
          </TabsTrigger>
        </TabsList>

        <TabsContent value="guia">
          <Card className="mt-4 max-w-2xl">
            <CardContent className="space-y-3 p-4">
              {campoPeriodo}
              <Button onClick={gerarGuia} disabled={gerandoGuia}>
                {gerandoGuia ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Gerar guia
              </Button>
              <ListaHistoricoDctfweb itens={historicoGuia} campos={[{ campo: 'guiaUrl', rotulo: 'Ver guia (DARF)' }]} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="recibo">
          <Card className="mt-4 max-w-2xl">
            <CardContent className="space-y-3 p-4">
              {campoPeriodo}
              {campoOpcionais}
              <Button onClick={consultarRecibo} disabled={consultandoRecibo}>
                {consultandoRecibo ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Consultar recibo
              </Button>
              <ListaHistoricoDctfweb itens={historicoRecibo} campos={[{ campo: 'reciboUrl', rotulo: 'Ver recibo' }]} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="completa">
          <Card className="mt-4 max-w-2xl">
            <CardContent className="space-y-3 p-4">
              {campoPeriodo}
              {campoOpcionais}
              <Button onClick={consultarCompleta} disabled={consultandoCompleta}>
                {consultandoCompleta ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Consultar declaração completa
              </Button>
              <ListaHistoricoDctfweb itens={historicoCompleta} campos={[{ campo: 'declaracaoCompletaUrl', rotulo: 'Ver declaração completa' }]} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="xml">
          <Card className="mt-4 max-w-2xl">
            <CardContent className="space-y-3 p-4">
              {campoPeriodo}
              <Button onClick={consultarXml} disabled={consultandoXml}>
                {consultandoXml ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Consultar XML
              </Button>
              <ListaHistoricoDctfweb itens={historicoXml} campos={[{ campo: 'xmlUrl', rotulo: 'Ver XML' }]} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transmitir">
          <Card className="mt-4 max-w-2xl">
            <CardContent className="space-y-3 p-4">
              {campoPeriodo}
              <p className="text-xs text-muted-foreground">Busca o XML da declaração em andamento, assina com o certificado digital da empresa e transmite pra Receita Federal.</p>
              <Button
                variant="destructive"
                onClick={() => {
                  setConfirmacaoAno('');
                  setDialogTransmitirAberto(true);
                }}
              >
                Transmitir declaração
              </Button>
              <ListaHistoricoDctfweb itens={historicoTransmissao} campos={[]} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={dialogTransmitirAberto} onOpenChange={setDialogTransmitirAberto}>
        <DialogContent className="max-w-md md:max-w-[85%]">
          <DialogHeader>
            <DialogTitle>
              Transmitir declaração DCTFWEB -- {anoPA}/{semMes ? '13º' : mesPA}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
              <AlertTriangle className="mr-1 inline h-4 w-4" /> Isso assina e transmite a declaração oficial pra Receita Federal. Não há como desfazer.
            </p>
            <div>
              <Label htmlFor="confirmacao-ano-dctfweb">Digite o ano ({anoPA}) pra confirmar</Label>
              <Input id="confirmacao-ano-dctfweb" value={confirmacaoAno} onChange={(e) => setConfirmacaoAno(e.target.value)} className="w-32" />
            </div>
            <Button variant="destructive" disabled={confirmacaoAno !== anoPA || transmitindo} className="w-full" onClick={confirmarTransmissao}>
              {transmitindo ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Confirmar transmissão
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </LayoutPrincipal>
  );
}
