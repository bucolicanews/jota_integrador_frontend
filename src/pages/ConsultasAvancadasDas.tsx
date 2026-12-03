import { useEffect, useState } from 'react';
import { AlertTriangle, FileSearch, Loader2 } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import { obterEmpresa } from '../servicos/empresas';
import {
  atualizarBeneficioMei,
  consultarDetalhePagamentoParcelaMei,
  consultarDividaAtivaMei,
  consultarParcelamentoMei,
  consultarUltimaDeclaracaoDasnSimei,
  consultarUltimaDeclaracaoPgdasd,
  contarDocumentosArrecadacao,
  emitirComprovanteArrecadacao,
  emitirDasExcessoDasnSimei,
  gerarDasCodigoBarrasMei,
  gerarDasParcelamentoMei,
  IDS_SERVICO_PARCELAMENTO_MEI,
  listarHistoricoConsultaDas,
  listarParcelasParaGerarMei,
  listarPedidosParcelamentoMei,
  PROGRAMAS_PARCELAMENTO_MEI,
  transmitirDeclaracaoDasnSimei,
} from '../servicos/das';
import { executarComAvisoDeCredito } from '../servicos/creditos';
import { showError, showSuccess } from '../utils/toast';

const mesAtual = () => new Date().toISOString().slice(0, 7).replace('-', '');
const anoAtual = () => String(new Date().getFullYear());
const formatarDataHora = (iso: string) => new Date(iso).toLocaleString('pt-BR');

// idServico exatos do backend -- mesma chave usada em GET .../das/historico/:idServico.
const ID_SERVICO = {
  ultimaDeclaracao: 'CONSULTIMADECREC14',
  codigoBarras: 'GERARDASCODBARRA22',
  beneficio: 'ATUBENEFICIO23',
  dividaAtiva: 'DIVIDAATIVA24',
  comprovante: 'COMPARRECADACAO72',
  contarDocumentos: 'CONTACONSDOCARRPG73',
  dasnSimeiTransmitir: 'TRANSDECLARACAO151',
  dasnSimeiConsultar: 'CONSULTIMADECREC152',
  dasnSimeiExcesso: 'GERARDASEXCESSO153',
};

/**
 * Página dedicada aos 6 serviços SERPRO "de gap" (CONSULTIMADECREC14, GERARDASCODBARRA22,
 * ATUBENEFICIO23, DIVIDAATIVA24, COMPARRECADACAO72, CONTACONSDOCARRPG73) -- não coube em
 * Das.tsx (já com 700+ linhas, ciclo de sync periódico) nem em Ccmei.tsx (sistema
 * diferente). Cada consulta bem-sucedida fica salva (histórico pedido pelo usuário
 * 2026-12-02, "pra não precisar rodar de novo") -- reabrir um item antigo da lista nunca
 * chama o SERPRO, nunca gasta crédito de novo.
 */
export default function ConsultasAvancadasDas() {
  const { empresaId, ehContador, ehPlataforma } = useEmpresaAtiva();
  const podeVerCredito = ehContador || ehPlataforma;
  const [ehMei, setEhMei] = useState(false);
  const [carregandoRegime, setCarregandoRegime] = useState(true);

  useEffect(() => {
    if (!empresaId) return;
    setCarregandoRegime(true);
    obterEmpresa(empresaId)
      .then((empresa: any) => setEhMei(empresa.regimeTributario === 'mei'))
      .catch(() => setEhMei(false))
      .finally(() => setCarregandoRegime(false));
  }, [empresaId]);

  // -- CONSULTIMADECREC14 --
  const [periodoDeclaracao, setPeriodoDeclaracao] = useState(mesAtual());
  const [consultandoDeclaracao, setConsultandoDeclaracao] = useState(false);
  const [historicoDeclaracao, setHistoricoDeclaracao] = useState<any[]>([]);

  useEffect(() => {
    if (!empresaId) return;
    listarHistoricoConsultaDas(empresaId, ID_SERVICO.ultimaDeclaracao).then(setHistoricoDeclaracao).catch(() => setHistoricoDeclaracao([]));
  }, [empresaId]);

  async function consultarUltimaDeclaracao() {
    if (!empresaId) return;
    setConsultandoDeclaracao(true);
    try {
      const { resultado: registro, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => consultarUltimaDeclaracaoPgdasd(empresaId, periodoDeclaracao));
      setHistoricoDeclaracao((atual) => [registro, ...atual]);
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível consultar a última declaração');
    } finally {
      setConsultandoDeclaracao(false);
    }
  }

  // -- GERARDASCODBARRA22 --
  const [periodoCodBarras, setPeriodoCodBarras] = useState(mesAtual());
  const [gerandoCodBarras, setGerandoCodBarras] = useState(false);
  const [historicoCodBarras, setHistoricoCodBarras] = useState<any[]>([]);

  useEffect(() => {
    if (!empresaId || !ehMei) return;
    listarHistoricoConsultaDas(empresaId, ID_SERVICO.codigoBarras).then(setHistoricoCodBarras).catch(() => setHistoricoCodBarras([]));
  }, [empresaId, ehMei]);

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
    if (!empresaId || !ehMei) return;
    listarHistoricoConsultaDas(empresaId, ID_SERVICO.beneficio).then(setHistoricoBeneficio).catch(() => setHistoricoBeneficio([]));
  }, [empresaId, ehMei]);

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
    if (!empresaId || !ehMei) return;
    listarHistoricoConsultaDas(empresaId, ID_SERVICO.dividaAtiva).then(setHistoricoDivida).catch(() => setHistoricoDivida([]));
  }, [empresaId, ehMei]);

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

  // -- COMPARRECADACAO72 --
  const [numeroDocumentoComprovante, setNumeroDocumentoComprovante] = useState('');
  const [emitindoComprovante, setEmitindoComprovante] = useState(false);
  const [historicoComprovante, setHistoricoComprovante] = useState<any[]>([]);

  useEffect(() => {
    if (!empresaId) return;
    listarHistoricoConsultaDas(empresaId, ID_SERVICO.comprovante).then(setHistoricoComprovante).catch(() => setHistoricoComprovante([]));
  }, [empresaId]);

  async function emitirComprovante() {
    if (!empresaId || !numeroDocumentoComprovante) return;
    setEmitindoComprovante(true);
    try {
      const { resultado: registro, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => emitirComprovanteArrecadacao(empresaId, numeroDocumentoComprovante));
      setHistoricoComprovante((atual) => [registro, ...atual]);
      if (registro.resultado?.comprovanteUrl) window.open(registro.resultado.comprovanteUrl, '_blank', 'noopener,noreferrer');
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível emitir o comprovante');
    } finally {
      setEmitindoComprovante(false);
    }
  }

  /** Reabre o PDF de um item antigo do histórico -- só regenera a signed URL, nunca chama o SERPRO de novo. */
  async function reabrirComprovante(idServicoRegistro: string, registroId: string) {
    if (!empresaId) return;
    const lista = await listarHistoricoConsultaDas(empresaId, idServicoRegistro);
    const item = lista.find((r: any) => r.id === registroId);
    if (item?.resultado?.comprovanteUrl) window.open(item.resultado.comprovanteUrl, '_blank', 'noopener,noreferrer');
  }

  // -- CONTACONSDOCARRPG73 --
  const [dataInicioContagem, setDataInicioContagem] = useState('');
  const [dataFimContagem, setDataFimContagem] = useState('');
  const [contando, setContando] = useState(false);
  const [historicoContagem, setHistoricoContagem] = useState<any[]>([]);

  useEffect(() => {
    if (!empresaId) return;
    listarHistoricoConsultaDas(empresaId, ID_SERVICO.contarDocumentos).then(setHistoricoContagem).catch(() => setHistoricoContagem([]));
  }, [empresaId]);

  async function contarDocumentos() {
    if (!empresaId) return;
    setContando(true);
    try {
      const { resultado: registro } = await executarComAvisoDeCredito(empresaId, () =>
        contarDocumentosArrecadacao(empresaId, { dataInicio: dataInicioContagem || undefined, dataFim: dataFimContagem || undefined }),
      );
      setHistoricoContagem((atual) => [registro, ...atual]);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível contar os documentos');
    } finally {
      setContando(false);
    }
  }

  // -- DASNSIMEI (declaração anual MEI) --
  const [anoDasnSimei, setAnoDasnSimei] = useState(anoAtual());
  const [valorReceitaComercio, setValorReceitaComercio] = useState('0');
  const [valorReceitaServico, setValorReceitaServico] = useState('0');
  const [indicadorEmpregado, setIndicadorEmpregado] = useState(false);
  const [dialogTransmitirAberto, setDialogTransmitirAberto] = useState(false);
  const [confirmacaoAno, setConfirmacaoAno] = useState('');
  const [transmitindoDeclaracaoAnual, setTransmitindoDeclaracaoAnual] = useState(false);
  const [historicoTransmissaoAnual, setHistoricoTransmissaoAnual] = useState<any[]>([]);
  const [consultandoDeclaracaoAnual, setConsultandoDeclaracaoAnual] = useState(false);
  const [historicoConsultaAnual, setHistoricoConsultaAnual] = useState<any[]>([]);
  const [emitindoExcesso, setEmitindoExcesso] = useState(false);
  const [historicoExcesso, setHistoricoExcesso] = useState<any[]>([]);

  useEffect(() => {
    if (!empresaId || !ehMei) return;
    listarHistoricoConsultaDas(empresaId, ID_SERVICO.dasnSimeiTransmitir).then(setHistoricoTransmissaoAnual).catch(() => setHistoricoTransmissaoAnual([]));
    listarHistoricoConsultaDas(empresaId, ID_SERVICO.dasnSimeiConsultar).then(setHistoricoConsultaAnual).catch(() => setHistoricoConsultaAnual([]));
    listarHistoricoConsultaDas(empresaId, ID_SERVICO.dasnSimeiExcesso).then(setHistoricoExcesso).catch(() => setHistoricoExcesso([]));
  }, [empresaId, ehMei]);

  async function confirmarTransmissaoAnual() {
    if (!empresaId) return;
    setTransmitindoDeclaracaoAnual(true);
    try {
      const { resultado: registro, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () =>
        transmitirDeclaracaoDasnSimei(empresaId, {
          anoCalendario: anoDasnSimei,
          valorReceitaComercio: Number(valorReceitaComercio),
          valorReceitaServico: Number(valorReceitaServico),
          indicadorEmpregado,
        }),
      );
      setHistoricoTransmissaoAnual((atual) => [registro, ...atual]);
      setDialogTransmitirAberto(false);
      showSuccess('Declaração anual (DASN-SIMEI) transmitida pro SERPRO.');
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível transmitir a declaração');
    } finally {
      setTransmitindoDeclaracaoAnual(false);
    }
  }

  async function consultarDeclaracaoAnual() {
    if (!empresaId) return;
    setConsultandoDeclaracaoAnual(true);
    try {
      const { resultado: registro, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => consultarUltimaDeclaracaoDasnSimei(empresaId, anoDasnSimei));
      setHistoricoConsultaAnual((atual) => [registro, ...atual]);
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível consultar a declaração');
    } finally {
      setConsultandoDeclaracaoAnual(false);
    }
  }

  async function emitirExcesso() {
    if (!empresaId) return;
    setEmitindoExcesso(true);
    try {
      const { resultado: registro, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => emitirDasExcessoDasnSimei(empresaId, anoDasnSimei));
      setHistoricoExcesso((atual) => [registro, ...atual]);
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível emitir o DAS de excesso');
    } finally {
      setEmitindoExcesso(false);
    }
  }

  // -- Parcelamento MEI (PARCMEI/PARCMEI-ESP/PERTMEI/RELPMEI) --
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
    if (!empresaId || !ehMei) return;
    listarHistoricoConsultaDas(empresaId, idsServicoPrograma.pedidosParc).then(setHistoricoPedidos).catch(() => setHistoricoPedidos([]));
    listarHistoricoConsultaDas(empresaId, idsServicoPrograma.parcelasParaGerar).then(setHistoricoParcelas).catch(() => setHistoricoParcelas([]));
    listarHistoricoConsultaDas(empresaId, idsServicoPrograma.obterParc).then(setHistoricoConsultaParcelamento).catch(() => setHistoricoConsultaParcelamento([]));
    listarHistoricoConsultaDas(empresaId, idsServicoPrograma.detPagtoParc).then(setHistoricoDetalhe).catch(() => setHistoricoDetalhe([]));
    listarHistoricoConsultaDas(empresaId, idsServicoPrograma.gerarDas).then(setHistoricoGerarDas).catch(() => setHistoricoGerarDas([]));
  }, [empresaId, ehMei, programaParcelamento]);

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
        <FileSearch className="mr-2 h-6 w-6" /> Consultas Avançadas (DAS)
      </h1>

      {carregandoRegime ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : (
        <Tabs defaultValue="ultima-declaracao" className="w-full">
          <TabsList className="flex h-auto flex-wrap justify-start gap-1">
            <TabsTrigger value="ultima-declaracao">Última Declaração</TabsTrigger>
            {ehMei && <TabsTrigger value="codigo-barras">DAS (código de barras)</TabsTrigger>}
            {ehMei && <TabsTrigger value="beneficio">Benefício</TabsTrigger>}
            {ehMei && <TabsTrigger value="divida-ativa">Dívida Ativa</TabsTrigger>}
            {ehMei && <TabsTrigger value="dasn-simei">Declaração Anual (DASN-SIMEI)</TabsTrigger>}
            {ehMei && <TabsTrigger value="parcelamento-mei">Parcelamento MEI</TabsTrigger>}
            <TabsTrigger value="comprovante">Comprovante de Pagamento</TabsTrigger>
            <TabsTrigger value="contar-documentos">Contar Documentos Pagos</TabsTrigger>
          </TabsList>

          <TabsContent value="ultima-declaracao">
            <Card className="mt-4 max-w-2xl">
              <CardContent className="space-y-3 p-6">
                <p className="text-sm text-muted-foreground">
                  Consulta a última declaração PGDAS-D transmitida pra um período, sem precisar saber o número do recibo de antemão.
                </p>
                <div className="flex flex-wrap items-end gap-2">
                  <div>
                    <Label htmlFor="periodo-declaracao">Período (AAAAMM)</Label>
                    <Input id="periodo-declaracao" value={periodoDeclaracao} onChange={(e) => setPeriodoDeclaracao(e.target.value)} className="w-32" />
                  </div>
                  <Button onClick={consultarUltimaDeclaracao} disabled={consultandoDeclaracao}>
                    {consultandoDeclaracao ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Consultar
                  </Button>
                </div>
                {historicoDeclaracao.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <p className="text-xs font-medium text-muted-foreground">Consultas já feitas</p>
                    {historicoDeclaracao.map((item) => (
                      <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm">
                        <div>
                          <p>Nº {item.resultado.numeroDeclaracao ?? '-'} <span className="text-xs text-muted-foreground">({item.resultado.periodoApuracao})</span></p>
                          <p className="text-xs text-muted-foreground">{formatarDataHora(item.criadoEm)}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {item.resultado.reciboUrl && <Button size="sm" variant="outline" onClick={() => window.open(item.resultado.reciboUrl, '_blank', 'noopener,noreferrer')}>Ver recibo</Button>}
                          {item.resultado.declaracaoUrl && <Button size="sm" variant="outline" onClick={() => window.open(item.resultado.declaracaoUrl, '_blank', 'noopener,noreferrer')}>Ver declaração</Button>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {ehMei && (
            <TabsContent value="codigo-barras">
              <Card className="mt-4 max-w-2xl">
                <CardContent className="space-y-3 p-6">
                  <p className="text-sm text-muted-foreground">
                    Gera o DAS do MEI só com código de barras (sem PDF) -- sempre consulta o SERPRO de novo, nunca cacheado.
                  </p>
                  <div className="flex flex-wrap items-end gap-2">
                    <div>
                      <Label htmlFor="periodo-cod-barras">Período (AAAAMM)</Label>
                      <Input id="periodo-cod-barras" value={periodoCodBarras} onChange={(e) => setPeriodoCodBarras(e.target.value)} className="w-32" />
                    </div>
                    <Button onClick={gerarCodigoBarras} disabled={gerandoCodBarras}>
                      {gerandoCodBarras ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                      Gerar
                    </Button>
                  </div>
                  {historicoCodBarras.length > 0 && (
                    <div className="space-y-2 pt-2">
                      <p className="text-xs font-medium text-muted-foreground">Já gerados</p>
                      {historicoCodBarras.map((item) => (
                        <div key={item.id} className="space-y-1 rounded-md border p-3 text-sm">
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
          )}

          {ehMei && (
            <TabsContent value="beneficio">
              <Card className="mt-4 max-w-2xl">
                <CardContent className="space-y-3 p-6">
                  <p className="text-sm text-muted-foreground">Atualiza o indicador de benefício (ex: salário-maternidade) do MEI por período.</p>
                  <div className="flex flex-wrap items-end gap-2">
                    <div>
                      <Label htmlFor="ano-beneficio">Ano</Label>
                      <Input id="ano-beneficio" value={anoBeneficio} onChange={(e) => setAnoBeneficio(e.target.value)} className="w-24" />
                    </div>
                    <div>
                      <Label htmlFor="periodos-beneficio">Períodos (AAAAMM, separados por vírgula)</Label>
                      <Input id="periodos-beneficio" value={periodosBeneficio} onChange={(e) => setPeriodosBeneficio(e.target.value)} className="w-56" />
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={indicadorBeneficio} onChange={(e) => setIndicadorBeneficio(e.target.checked)} />
                      Com benefício
                    </label>
                    <Button onClick={atualizarBeneficio} disabled={atualizandoBeneficio}>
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
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          )}

          {ehMei && (
            <TabsContent value="divida-ativa">
              <Card className="mt-4 max-w-2xl">
                <CardContent className="space-y-3 p-6">
                  <p className="text-sm text-muted-foreground">Consulta a dívida ativa do MEI por ano-calendário.</p>
                  <div className="flex flex-wrap items-end gap-2">
                    <div>
                      <Label htmlFor="ano-divida">Ano</Label>
                      <Input id="ano-divida" value={anoDivida} onChange={(e) => setAnoDivida(e.target.value)} className="w-24" />
                    </div>
                    <Button onClick={consultarDivida} disabled={consultandoDivida}>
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
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          )}

          {ehMei && (
            <TabsContent value="dasn-simei">
              <Card className="mt-4 max-w-2xl">
                <CardContent className="space-y-4 p-6">
                  <p className="text-sm text-muted-foreground">Declaração anual do MEI (DASN-SIMEI) -- transmitir, consultar e emitir DAS de excesso de receita bruta.</p>
                  <div>
                    <Label htmlFor="ano-dasn-simei">Ano-calendário (AAAA)</Label>
                    <Input id="ano-dasn-simei" value={anoDasnSimei} onChange={(e) => setAnoDasnSimei(e.target.value)} className="w-24" />
                  </div>

                  <div className="space-y-3 rounded-md border p-3">
                    <p className="text-sm font-medium">Transmitir declaração</p>
                    <div className="flex flex-wrap items-end gap-2">
                      <div>
                        <Label htmlFor="receita-comercio">Receita bruta total -- comércio/indústria</Label>
                        <Input id="receita-comercio" type="number" value={valorReceitaComercio} onChange={(e) => setValorReceitaComercio(e.target.value)} className="w-48" />
                      </div>
                      <div>
                        <Label htmlFor="receita-servico">Receita bruta total -- serviço</Label>
                        <Input id="receita-servico" type="number" value={valorReceitaServico} onChange={(e) => setValorReceitaServico(e.target.value)} className="w-48" />
                      </div>
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={indicadorEmpregado} onChange={(e) => setIndicadorEmpregado(e.target.checked)} />
                        Teve empregado no ano
                      </label>
                    </div>
                    <Button variant="destructive" onClick={() => { setConfirmacaoAno(''); setDialogTransmitirAberto(true); }}>
                      Transmitir declaração anual
                    </Button>
                    {historicoTransmissaoAnual.length > 0 && (
                      <div className="space-y-2 pt-2">
                        <p className="text-xs font-medium text-muted-foreground">Já transmitidas</p>
                        {historicoTransmissaoAnual.map((item) => (
                          <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2 text-sm">
                            <div>
                              <p>Ano {item.resultado.anoCalendario} -- idDeclaração {item.resultado.idDeclaracao ?? '-'}</p>
                              <p className="text-xs text-muted-foreground">{formatarDataHora(item.criadoEm)}</p>
                            </div>
                            {item.resultado.reciboUrl && <Button size="sm" variant="outline" onClick={() => window.open(item.resultado.reciboUrl, '_blank', 'noopener,noreferrer')}>Ver recibo</Button>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-3 rounded-md border p-3">
                    <p className="text-sm font-medium">Consultar declaração já transmitida</p>
                    <Button onClick={consultarDeclaracaoAnual} disabled={consultandoDeclaracaoAnual}>
                      {consultandoDeclaracaoAnual ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                      Consultar
                    </Button>
                    {historicoConsultaAnual.length > 0 && (
                      <div className="space-y-2 pt-2">
                        {historicoConsultaAnual.map((item) => (
                          <div key={item.id} className="rounded-md border p-2 text-sm">
                            <p className="text-xs text-muted-foreground">{formatarDataHora(item.criadoEm)} -- ano {item.resultado.anoCalendario}</p>
                            {(item.resultado.declaracoes ?? []).length === 0 ? (
                              <p className="text-muted-foreground">Nenhuma declaração encontrada pra esse ano.</p>
                            ) : (
                              item.resultado.declaracoes.map((d: any, i: number) => (
                                <div key={i} className="flex flex-wrap items-center justify-between gap-2 py-1">
                                  <span>idDeclaração {d.idDeclaracao ?? '-'}</span>
                                  {d.reciboUrl && <Button size="sm" variant="outline" onClick={() => window.open(d.reciboUrl, '_blank', 'noopener,noreferrer')}>Ver recibo</Button>}
                                </div>
                              ))
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-3 rounded-md border p-3">
                    <p className="text-sm font-medium">DAS de excesso de receita bruta</p>
                    <Button onClick={emitirExcesso} disabled={emitindoExcesso}>
                      {emitindoExcesso ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                      Emitir
                    </Button>
                    {historicoExcesso.length > 0 && (
                      <div className="space-y-2 pt-2">
                        {historicoExcesso.map((item) => (
                          <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2 text-sm">
                            <div>
                              <p>Valor total: {item.resultado.valorTotal ?? '-'}</p>
                              <p className="text-xs text-muted-foreground">{formatarDataHora(item.criadoEm)}</p>
                            </div>
                            {item.resultado.documentoUrl && <Button size="sm" variant="outline" onClick={() => window.open(item.resultado.documentoUrl, '_blank', 'noopener,noreferrer')}>Ver PDF</Button>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          )}

          {ehMei && (
            <TabsContent value="parcelamento-mei">
              <Card className="mt-4 max-w-2xl">
                <CardContent className="space-y-4 p-6">
                  <p className="text-sm text-muted-foreground">Parcelamento de dívidas do MEI (PARCMEI, PARCMEI-ESP, PERTMEI ou RELPMEI).</p>
                  <div>
                    <Label htmlFor="programa-parcelamento">Programa</Label>
                    <Select value={programaParcelamento} onValueChange={setProgramaParcelamento}>
                      <SelectTrigger id="programa-parcelamento" className="w-56">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PROGRAMAS_PARCELAMENTO_MEI.map((p) => (
                          <SelectItem key={p} value={p}>{p}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2 rounded-md border p-3">
                    <p className="text-sm font-medium">Pedidos de parcelamento</p>
                    <Button size="sm" onClick={listarPedidos} disabled={listandoPedidos}>
                      {listandoPedidos ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                      Listar
                    </Button>
                    {historicoPedidos.length > 0 && (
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
                    )}
                  </div>

                  <div className="space-y-2 rounded-md border p-3">
                    <p className="text-sm font-medium">Parcelas disponíveis pra gerar</p>
                    <Button size="sm" onClick={listarParcelas} disabled={listandoParcelas}>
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
                  </div>

                  <div className="space-y-2 rounded-md border p-3">
                    <p className="text-sm font-medium">Consultar parcelamento</p>
                    <div className="flex flex-wrap items-end gap-2">
                      <Input placeholder="Número do parcelamento" value={numeroParcelamentoConsulta} onChange={(e) => setNumeroParcelamentoConsulta(e.target.value)} className="w-48" />
                      <Button size="sm" onClick={consultarParcelamento} disabled={consultandoParcelamento || !numeroParcelamentoConsulta}>
                        {consultandoParcelamento ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        Consultar
                      </Button>
                    </div>
                    {historicoConsultaParcelamento.map((item) => (
                      <pre key={item.id} className="overflow-x-auto rounded bg-muted p-2 text-xs">{JSON.stringify(item.resultado.parcelamento, null, 2)}</pre>
                    ))}
                  </div>

                  <div className="space-y-2 rounded-md border p-3">
                    <p className="text-sm font-medium">Detalhe de pagamento de uma parcela</p>
                    <div className="flex flex-wrap items-end gap-2">
                      <Input placeholder="Número do parcelamento" value={numeroParcelamentoDetalhe} onChange={(e) => setNumeroParcelamentoDetalhe(e.target.value)} className="w-48" />
                      <Input placeholder="AAAAMM" value={anoMesParcelaDetalhe} onChange={(e) => setAnoMesParcelaDetalhe(e.target.value)} className="w-28" />
                      <Button size="sm" onClick={consultarDetalhe} disabled={consultandoDetalhe || !numeroParcelamentoDetalhe}>
                        {consultandoDetalhe ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        Consultar
                      </Button>
                    </div>
                    {historicoDetalhe.map((item) => (
                      <pre key={item.id} className="overflow-x-auto rounded bg-muted p-2 text-xs">{JSON.stringify(item.resultado.detalhe, null, 2)}</pre>
                    ))}
                  </div>

                  <div className="space-y-2 rounded-md border p-3">
                    <p className="text-sm font-medium">Emitir DAS de uma parcela</p>
                    <div className="flex flex-wrap items-end gap-2">
                      <Input placeholder="AAAAMM" value={parcelaParaEmitir} onChange={(e) => setParcelaParaEmitir(e.target.value)} className="w-28" />
                      <Button size="sm" onClick={gerarDasParcelamento} disabled={gerandoDasParcelamento}>
                        {gerandoDasParcelamento ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        Emitir
                      </Button>
                    </div>
                    {historicoGerarDas.length > 0 && (
                      <div className="space-y-2">
                        {historicoGerarDas.map((item) => (
                          <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2 text-sm">
                            <span>Parcela {item.resultado.parcelaParaEmitir}</span>
                            {item.resultado.documentoUrl && <Button size="sm" variant="outline" onClick={() => window.open(item.resultado.documentoUrl, '_blank', 'noopener,noreferrer')}>Ver PDF</Button>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          )}

          <TabsContent value="comprovante">
            <Card className="mt-4 max-w-2xl">
              <CardContent className="space-y-3 p-6">
                <p className="text-sm text-muted-foreground">Emite o comprovante de arrecadação em PDF a partir do número do documento de pagamento (PAGTOWEB).</p>
                <div className="flex flex-wrap items-end gap-2">
                  <div>
                    <Label htmlFor="numero-documento-comprovante">Número do documento</Label>
                    <Input id="numero-documento-comprovante" value={numeroDocumentoComprovante} onChange={(e) => setNumeroDocumentoComprovante(e.target.value)} className="w-56" />
                  </div>
                  <Button onClick={emitirComprovante} disabled={emitindoComprovante || !numeroDocumentoComprovante}>
                    {emitindoComprovante ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Emitir comprovante
                  </Button>
                </div>
                {historicoComprovante.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <p className="text-xs font-medium text-muted-foreground">Já emitidos</p>
                    {historicoComprovante.map((item) => (
                      <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm">
                        <div>
                          <p>Documento {item.resultado.numeroDocumento}</p>
                          <p className="text-xs text-muted-foreground">{formatarDataHora(item.criadoEm)}</p>
                        </div>
                        <Button size="sm" variant="outline" onClick={() => reabrirComprovante(ID_SERVICO.comprovante, item.id)}>Baixar</Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="contar-documentos">
            <Card className="mt-4 max-w-2xl">
              <CardContent className="space-y-3 p-6">
                <p className="text-sm text-muted-foreground">Conta quantos documentos de arrecadação foram pagos num período (sem filtro de data, usa a janela padrão do SERPRO).</p>
                <div className="flex flex-wrap items-end gap-2">
                  <div>
                    <Label htmlFor="data-inicio-contagem">De</Label>
                    <Input id="data-inicio-contagem" type="date" value={dataInicioContagem} onChange={(e) => setDataInicioContagem(e.target.value)} className="w-40" />
                  </div>
                  <div>
                    <Label htmlFor="data-fim-contagem">Até</Label>
                    <Input id="data-fim-contagem" type="date" value={dataFimContagem} onChange={(e) => setDataFimContagem(e.target.value)} className="w-40" />
                  </div>
                  <Button onClick={contarDocumentos} disabled={contando}>
                    {contando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Contar
                  </Button>
                </div>
                {historicoContagem.length > 0 && (
                  <div className="space-y-1 pt-2">
                    <p className="text-xs font-medium text-muted-foreground">Já consultadas</p>
                    {historicoContagem.map((item) => (
                      <p key={item.id} className="text-sm">
                        {formatarDataHora(item.criadoEm)}
                        {(item.resultado.dataInicio || item.resultado.dataFim) && ` (${item.resultado.dataInicio ?? '...'} a ${item.resultado.dataFim ?? '...'})`}
                        : <span className="font-medium">{item.resultado.quantidade ?? '-'}</span> documento(s)
                      </p>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}

      <Dialog open={dialogTransmitirAberto} onOpenChange={setDialogTransmitirAberto}>
        <DialogContent className="max-w-md md:max-w-[85%]">
          <DialogHeader>
            <DialogTitle>Transmitir declaração anual (DASN-SIMEI) -- ano {anoDasnSimei}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
              <AlertTriangle className="mr-1 inline h-4 w-4" /> Isso transmite a declaração anual oficial do MEI pra Receita Federal. Não há como desfazer.
              Confira os valores antes de prosseguir.
            </p>
            <div className="rounded-md border p-3 text-sm">
              <p>Receita comércio/indústria: {valorReceitaComercio}</p>
              <p>Receita serviço: {valorReceitaServico}</p>
              <p>Teve empregado: {indicadorEmpregado ? 'Sim' : 'Não'}</p>
            </div>
            <div>
              <Label htmlFor="confirmacao-ano">Digite o ano ({anoDasnSimei}) pra confirmar</Label>
              <Input id="confirmacao-ano" value={confirmacaoAno} onChange={(e) => setConfirmacaoAno(e.target.value)} className="w-32" />
            </div>
            <Button variant="destructive" disabled={confirmacaoAno !== anoDasnSimei || transmitindoDeclaracaoAnual} onClick={confirmarTransmissaoAnual}>
              {transmitindoDeclaracaoAnual ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Confirmar transmissão
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </LayoutPrincipal>
  );
}
