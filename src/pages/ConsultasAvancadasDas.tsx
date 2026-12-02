import { useEffect, useState } from 'react';
import { FileSearch, Loader2 } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import { obterEmpresa } from '../servicos/empresas';
import {
  atualizarBeneficioMei,
  baixarComprovanteArrecadacao,
  consultarDividaAtivaMei,
  consultarUltimaDeclaracaoPgdasd,
  contarDocumentosArrecadacao,
  gerarDasCodigoBarrasMei,
} from '../servicos/das';
import { executarComAvisoDeCredito } from '../servicos/creditos';
import { showError, showSuccess } from '../utils/toast';

const mesAtual = () => new Date().toISOString().slice(0, 7).replace('-', '');
const anoAtual = () => String(new Date().getFullYear());

/**
 * Página dedicada aos 6 serviços SERPRO "de gap" implementados em 2026-12-02
 * (CONSULTIMADECREC14, GERARDASCODBARRA22, ATUBENEFICIO23, DIVIDAATIVA24,
 * COMPARRECADACAO72, CONTACONSDOCARRPG73) -- não coube em Das.tsx (já com 700+ linhas,
 * ciclo de sync periódico) nem em Ccmei.tsx (sistema diferente). Nenhum confirmado
 * contra produção ainda, exceto CONSULTIMADECREC14 e CONTACONSDOCARRPG73.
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
  const [ultimaDeclaracao, setUltimaDeclaracao] = useState<any>(null);

  async function consultarUltimaDeclaracao() {
    if (!empresaId) return;
    setConsultandoDeclaracao(true);
    setUltimaDeclaracao(null);
    try {
      const { resultado } = await executarComAvisoDeCredito(empresaId, () => consultarUltimaDeclaracaoPgdasd(empresaId, periodoDeclaracao));
      setUltimaDeclaracao(resultado);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível consultar a última declaração');
    } finally {
      setConsultandoDeclaracao(false);
    }
  }

  function abrirPdfBase64(base64: string | null, nomeArquivo: string) {
    if (!base64) return;
    const aba = window.open('', '_blank');
    if (!aba) return;
    aba.document.write(`<iframe src="data:application/pdf;base64,${base64}" title="${nomeArquivo}" style="width:100%;height:100%;border:none"></iframe>`);
  }

  // -- GERARDASCODBARRA22 --
  const [periodoCodBarras, setPeriodoCodBarras] = useState(mesAtual());
  const [gerandoCodBarras, setGerandoCodBarras] = useState(false);
  const [dasCodBarras, setDasCodBarras] = useState<any>(null);

  async function gerarCodigoBarras() {
    if (!empresaId) return;
    setGerandoCodBarras(true);
    setDasCodBarras(null);
    try {
      const { resultado, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => gerarDasCodigoBarrasMei(empresaId, periodoCodBarras));
      setDasCodBarras(resultado);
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
  const [resultadoBeneficio, setResultadoBeneficio] = useState<any[]>([]);

  async function atualizarBeneficio() {
    if (!empresaId) return;
    const periodos = periodosBeneficio.split(',').map((p) => p.trim()).filter(Boolean);
    if (periodos.length === 0) {
      showError('Informe ao menos um período (AAAAMM, separado por vírgula)');
      return;
    }
    setAtualizandoBeneficio(true);
    setResultadoBeneficio([]);
    try {
      const infoBeneficio = periodos.map((periodoApuracao) => ({ periodoApuracao, indicadorBeneficio }));
      const { resultado, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => atualizarBeneficioMei(empresaId, anoBeneficio, infoBeneficio));
      setResultadoBeneficio(resultado);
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
  const [divida, setDivida] = useState<any[] | null>(null);

  async function consultarDivida() {
    if (!empresaId) return;
    setConsultandoDivida(true);
    setDivida(null);
    try {
      const { resultado } = await executarComAvisoDeCredito(empresaId, () => consultarDividaAtivaMei(empresaId, anoDivida));
      setDivida(resultado);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível consultar a dívida ativa');
    } finally {
      setConsultandoDivida(false);
    }
  }

  // -- COMPARRECADACAO72 --
  const [numeroDocumentoComprovante, setNumeroDocumentoComprovante] = useState('');
  const [baixandoComprovante, setBaixandoComprovante] = useState(false);

  async function baixarComprovante() {
    if (!empresaId || !numeroDocumentoComprovante) return;
    setBaixandoComprovante(true);
    try {
      const { resultado: blob, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => baixarComprovanteArrecadacao(empresaId, numeroDocumentoComprovante));
      const url = URL.createObjectURL(blob as Blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível emitir o comprovante');
    } finally {
      setBaixandoComprovante(false);
    }
  }

  // -- CONTACONSDOCARRPG73 --
  const [dataInicioContagem, setDataInicioContagem] = useState('');
  const [dataFimContagem, setDataFimContagem] = useState('');
  const [contando, setContando] = useState(false);
  const [quantidadeDocumentos, setQuantidadeDocumentos] = useState<number | null>(null);

  async function contarDocumentos() {
    if (!empresaId) return;
    setContando(true);
    setQuantidadeDocumentos(null);
    try {
      const { resultado } = await executarComAvisoDeCredito(empresaId, () =>
        contarDocumentosArrecadacao(empresaId, { dataInicio: dataInicioContagem || undefined, dataFim: dataFimContagem || undefined }),
      );
      setQuantidadeDocumentos(typeof resultado === 'number' ? resultado : Number(resultado) || 0);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível contar os documentos');
    } finally {
      setContando(false);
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
            <TabsTrigger value="comprovante">Comprovante de Pagamento</TabsTrigger>
            <TabsTrigger value="contar-documentos">Contar Documentos Pagos</TabsTrigger>
          </TabsList>

          <TabsContent value="ultima-declaracao">
            <Card className="mt-4 max-w-xl">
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
                {ultimaDeclaracao && (
                  <div className="space-y-2 rounded-md border p-3 text-sm">
                    <p>
                      <span className="font-medium">Número da declaração:</span> {ultimaDeclaracao.numeroDeclaracao ?? '-'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => abrirPdfBase64(ultimaDeclaracao.reciboPdfBase64, 'recibo.pdf')} disabled={!ultimaDeclaracao.reciboPdfBase64}>
                        Ver recibo
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => abrirPdfBase64(ultimaDeclaracao.declaracaoPdfBase64, 'declaracao.pdf')} disabled={!ultimaDeclaracao.declaracaoPdfBase64}>
                        Ver declaração
                      </Button>
                    </div>
                    {ultimaDeclaracao.maed && <p className="text-xs text-muted-foreground">Há MAED (multa por atraso na entrega) pra este período.</p>}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {ehMei && (
            <TabsContent value="codigo-barras">
              <Card className="mt-4 max-w-xl">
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
                  {dasCodBarras && (
                    <div className="space-y-1 rounded-md border p-3 text-sm">
                      <p><span className="font-medium">Vencimento:</span> {dasCodBarras.dataVencimento ?? '-'}</p>
                      <p><span className="font-medium">Valor total:</span> {dasCodBarras.valorTotal ?? '-'}</p>
                      <p className="break-all font-mono text-xs">{(dasCodBarras.codigoDeBarras ?? []).join(' ')}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          )}

          {ehMei && (
            <TabsContent value="beneficio">
              <Card className="mt-4 max-w-xl">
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
                  {resultadoBeneficio.length > 0 && (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Período</TableHead>
                          <TableHead>Benefício</TableHead>
                          <TableHead>Período agrupado</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {resultadoBeneficio.map((item, i) => (
                          <TableRow key={i}>
                            <TableCell>{item.periodoApuracaoOriginal}</TableCell>
                            <TableCell>{item.indicadorBeneficio ? 'Sim' : 'Não'}</TableCell>
                            <TableCell>{item.periodoApuracaoAgrupado ?? '-'}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          )}

          {ehMei && (
            <TabsContent value="divida-ativa">
              <Card className="mt-4 max-w-xl">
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
                  {divida && (
                    divida.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Nenhuma dívida ativa encontrada pra esse ano.</p>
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
                          {divida.map((item, i) => (
                            <TableRow key={i}>
                              <TableCell>{item.periodoApuracao}</TableCell>
                              <TableCell>{item.tributo}</TableCell>
                              <TableCell>{item.valor}</TableCell>
                              <TableCell>{item.enteFederado}</TableCell>
                              <TableCell>{item.situacaoDebito}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          )}

          <TabsContent value="comprovante">
            <Card className="mt-4 max-w-xl">
              <CardContent className="space-y-3 p-6">
                <p className="text-sm text-muted-foreground">Emite o comprovante de arrecadação em PDF a partir do número do documento de pagamento (PAGTOWEB).</p>
                <div className="flex flex-wrap items-end gap-2">
                  <div>
                    <Label htmlFor="numero-documento-comprovante">Número do documento</Label>
                    <Input id="numero-documento-comprovante" value={numeroDocumentoComprovante} onChange={(e) => setNumeroDocumentoComprovante(e.target.value)} className="w-56" />
                  </div>
                  <Button onClick={baixarComprovante} disabled={baixandoComprovante || !numeroDocumentoComprovante}>
                    {baixandoComprovante ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Emitir comprovante
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="contar-documentos">
            <Card className="mt-4 max-w-xl">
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
                {quantidadeDocumentos !== null && <p className="text-sm">Documentos pagos encontrados: <span className="font-medium">{quantidadeDocumentos}</span></p>}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </LayoutPrincipal>
  );
}
