import { useEffect, useState } from 'react';
import { AlertTriangle, FileSignature, Loader2 } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import BarraAcoesFixaMobile from '../components/layout/BarraAcoesFixaMobile';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import LinhasRepetiveisDefis from '../components/defis/LinhasRepetiveisDefis';
import EstabelecimentoDefisForm from '../components/defis/EstabelecimentoDefisForm';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import {
  consultarDeclaracaoReciboDefis,
  consultarDeclaracoesDefis,
  consultarUltimaDeclaracaoReciboDefis,
  listarHistoricoConsultaDas,
  transmitirDeclaracaoDefis,
} from '../servicos/das';
import { obterEmpresa } from '../servicos/empresas';
import { executarComAvisoDeCredito } from '../servicos/creditos';
import { showError, showSuccess } from '../utils/toast';

const anoAtual = () => String(new Date().getFullYear());
const formatarDataHora = (iso: string) => new Date(iso).toLocaleString('pt-BR');

const ID_SERVICO = { transmitir: 'TRANSDECLARACAO141', consultar: 'CONSDECLARACAO142', ultima: 'CONSULTIMADECREC143', porId: 'CONSDECREC144' };

const CAMPOS_SOCIO = [
  { chave: 'cpf', label: 'CPF', tipo: 'texto' as const, largura: 'w-full sm:w-32' },
  { chave: 'rendimentosIsentos', label: 'Rend. isentos', tipo: 'numero' as const },
  { chave: 'rendimentosTributaveis', label: 'Rend. tributáveis', tipo: 'numero' as const },
  { chave: 'participacaoCapitalSocial', label: 'Participação capital', tipo: 'numero' as const },
  { chave: 'irRetidoFonte', label: 'IR retido na fonte', tipo: 'numero' as const },
];
const CAMPOS_EXPORTADORA = [
  { chave: 'cnpjCompleto', label: 'CNPJ', tipo: 'texto' as const, largura: 'w-full sm:w-40' },
  { chave: 'valor', label: 'Valor', tipo: 'numero' as const },
];
const CAMPOS_DOACAO = [
  { chave: 'cnpjBeneficiario', label: 'CNPJ beneficiário', tipo: 'texto' as const, largura: 'w-full sm:w-40' },
  { chave: 'tipoBeneficiario', label: 'Tipo', tipo: 'numero' as const, largura: 'w-full sm:w-20' },
  { chave: 'formaDoacao', label: 'Forma', tipo: 'numero' as const, largura: 'w-full sm:w-20' },
  { chave: 'valor', label: 'Valor', tipo: 'numero' as const },
];

/**
 * DEFIS (declaração anual Simples Nacional, ME/EPP -- nunca MEI) -- 4 abas, 1 por
 * idServico (TRANSDECLARACAO141/CONSDECLARACAO142/CONSULTIMADECREC143/CONSDECREC144),
 * mesmo padrão de MeiDeclaracaoAnual.tsx. Payload de Transmitir é bem maior que o da
 * DASN-SIMEI (sócios/estabelecimentos são arrays, cada estabelecimento com um bloco
 * grande de campos opcionais) -- ver EstabelecimentoDefisForm/LinhasRepetiveisDefis.
 */
export default function DefisDeclaracaoAnual() {
  const { empresaId, ehContador, ehPlataforma } = useEmpresaAtiva();
  const podeVerCredito = ehContador || ehPlataforma;
  const [naoAplicavel, setNaoAplicavel] = useState(false);
  const [carregandoRegime, setCarregandoRegime] = useState(true);

  useEffect(() => {
    if (!empresaId) return;
    setCarregandoRegime(true);
    obterEmpresa(empresaId)
      .then((empresa: any) => setNaoAplicavel(empresa.regimeTributario !== 'simples_nacional'))
      .catch(() => setNaoAplicavel(false))
      .finally(() => setCarregandoRegime(false));
  }, [empresaId]);

  const [anoCalendario, setAnoCalendario] = useState(anoAtual());

  // --- Transmitir ---
  const [ganhoCapital, setGanhoCapital] = useState('0');
  const [qtdEmpregadoInicial, setQtdEmpregadoInicial] = useState('0');
  const [qtdEmpregadoFinal, setQtdEmpregadoFinal] = useState('0');
  const [lucroContabil, setLucroContabil] = useState('');
  const [receitaExportacaoDireta, setReceitaExportacaoDireta] = useState('0');
  const [ganhoRendaVariavel, setGanhoRendaVariavel] = useState('0');
  const [participacaoCotasTesouraria, setParticipacaoCotasTesouraria] = useState('');
  const [socios, setSocios] = useState<Record<string, any>[]>([]);
  const [comerciaisExportadoras, setComerciaisExportadoras] = useState<Record<string, any>[]>([]);
  const [doacoesCampanhaEleitoral, setDoacoesCampanhaEleitoral] = useState<Record<string, any>[]>([]);
  const [estabelecimentos, setEstabelecimentos] = useState<Record<string, any>[]>([]);
  const [temSituacaoEspecial, setTemSituacaoEspecial] = useState(false);
  const [tipoEvento, setTipoEvento] = useState('1');
  const [dataEvento, setDataEvento] = useState('');
  const [inatividade, setInatividade] = useState<string>('');
  const [temNaoOptante, setTemNaoOptante] = useState(false);
  const [naoOptante, setNaoOptante] = useState({ administracaoTributaria: '1', uf: '', codigoMunicipio: '', numeroProcesso: '' });

  const [dialogTransmitirAberto, setDialogTransmitirAberto] = useState(false);
  const [confirmacaoAno, setConfirmacaoAno] = useState('');
  const [transmitindo, setTransmitindo] = useState(false);
  const [historicoTransmissao, setHistoricoTransmissao] = useState<any[]>([]);

  // --- Consultar declarações / última / por id ---
  const [consultandoDeclaracoes, setConsultandoDeclaracoes] = useState(false);
  const [historicoDeclaracoes, setHistoricoDeclaracoes] = useState<any[]>([]);
  const [consultandoUltima, setConsultandoUltima] = useState(false);
  const [historicoUltima, setHistoricoUltima] = useState<any[]>([]);
  const [idDefisBusca, setIdDefisBusca] = useState('');
  const [consultandoPorId, setConsultandoPorId] = useState(false);
  const [historicoPorId, setHistoricoPorId] = useState<any[]>([]);

  useEffect(() => {
    if (!empresaId) return;
    listarHistoricoConsultaDas(empresaId, ID_SERVICO.transmitir).then(setHistoricoTransmissao).catch(() => setHistoricoTransmissao([]));
    listarHistoricoConsultaDas(empresaId, ID_SERVICO.consultar).then(setHistoricoDeclaracoes).catch(() => setHistoricoDeclaracoes([]));
    listarHistoricoConsultaDas(empresaId, ID_SERVICO.ultima).then(setHistoricoUltima).catch(() => setHistoricoUltima([]));
    listarHistoricoConsultaDas(empresaId, ID_SERVICO.porId).then(setHistoricoPorId).catch(() => setHistoricoPorId([]));
  }, [empresaId]);

  async function confirmarTransmissao() {
    if (!empresaId) return;
    setTransmitindo(true);
    try {
      const dados: Record<string, any> = {
        anoCalendario,
        empresa: {
          ganhoCapital: Number(ganhoCapital),
          qtdEmpregadoInicial: Number(qtdEmpregadoInicial),
          qtdEmpregadoFinal: Number(qtdEmpregadoFinal),
          receitaExportacaoDireta: Number(receitaExportacaoDireta),
          ganhoRendaVariavel: Number(ganhoRendaVariavel),
          socios,
          estabelecimentos,
          ...(lucroContabil !== '' && { lucroContabil: Number(lucroContabil) }),
          ...(participacaoCotasTesouraria !== '' && { participacaoCotasTesouraria: Number(participacaoCotasTesouraria) }),
          ...(comerciaisExportadoras.length > 0 && { comerciaisExportadoras }),
          ...(doacoesCampanhaEleitoral.length > 0 && { doacoesCampanhaEleitoral }),
        },
      };
      if (temSituacaoEspecial) dados.situacaoEspecial = { tipoEvento: Number(tipoEvento), dataEvento: Number(dataEvento) };
      if (inatividade !== '') dados.inatividade = Number(inatividade);
      if (temNaoOptante) dados.naoOptante = { ...naoOptante, administracaoTributaria: Number(naoOptante.administracaoTributaria) };

      const { resultado: registro, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => transmitirDeclaracaoDefis(empresaId, dados));
      setHistoricoTransmissao((atual) => [registro, ...atual]);
      setDialogTransmitirAberto(false);
      showSuccess('Declaração DEFIS transmitida pro SERPRO.');
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível transmitir a declaração');
    } finally {
      setTransmitindo(false);
    }
  }

  async function consultarDeclaracoes() {
    if (!empresaId) return;
    setConsultandoDeclaracoes(true);
    try {
      const { resultado: registro, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => consultarDeclaracoesDefis(empresaId));
      setHistoricoDeclaracoes((atual) => [registro, ...atual]);
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível consultar as declarações');
    } finally {
      setConsultandoDeclaracoes(false);
    }
  }

  async function consultarUltima() {
    if (!empresaId) return;
    setConsultandoUltima(true);
    try {
      const { resultado: registro, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => consultarUltimaDeclaracaoReciboDefis(empresaId, anoCalendario));
      setHistoricoUltima((atual) => [registro, ...atual]);
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível consultar a última declaração');
    } finally {
      setConsultandoUltima(false);
    }
  }

  async function consultarPorId() {
    if (!empresaId || !idDefisBusca) return;
    setConsultandoPorId(true);
    try {
      const { resultado: registro, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => consultarDeclaracaoReciboDefis(empresaId, idDefisBusca));
      setHistoricoPorId((atual) => [registro, ...atual]);
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível consultar a declaração');
    } finally {
      setConsultandoPorId(false);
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
        <FileSignature className="mr-2 h-6 w-6" /> Declaração Anual (DEFIS)
      </h1>

      {carregandoRegime ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : naoAplicavel ? (
        <p className="text-sm text-muted-foreground">Este módulo é aplicável apenas a empresas do Simples Nacional (ME/EPP) -- MEI usa a Declaração Anual na seção MEI.</p>
      ) : (
        <>
          <div className="pb-24 md:pb-0">
            <div className="mb-4 max-w-2xl">
              <Label htmlFor="ano-defis">Ano-calendário (AAAA)</Label>
              <Input id="ano-defis" value={anoCalendario} onChange={(e) => setAnoCalendario(e.target.value)} className="w-24" />
            </div>

            <Tabs defaultValue="transmitir" className="w-full">
              <TabsList className="flex h-auto w-full flex-col items-center gap-1.5 sm:flex-row sm:flex-wrap sm:justify-start">
                <TabsTrigger value="transmitir" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
                  Transmitir Declaração
                </TabsTrigger>
                <TabsTrigger value="declaracoes" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
                  Consultar Declarações
                </TabsTrigger>
                <TabsTrigger value="ultima" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
                  Última Declaração + Recibo
                </TabsTrigger>
                <TabsTrigger value="porId" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
                  Declaração + Recibo por ID
                </TabsTrigger>
              </TabsList>

              <TabsContent value="transmitir">
                <Card className="mt-4 max-w-4xl">
                  <CardContent className="space-y-4 p-4">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      <div><Label className="text-xs">Ganho de capital</Label><Input type="number" value={ganhoCapital} onChange={(e) => setGanhoCapital(e.target.value)} /></div>
                      <div><Label className="text-xs">Empregados -- início</Label><Input type="number" value={qtdEmpregadoInicial} onChange={(e) => setQtdEmpregadoInicial(e.target.value)} /></div>
                      <div><Label className="text-xs">Empregados -- fim</Label><Input type="number" value={qtdEmpregadoFinal} onChange={(e) => setQtdEmpregadoFinal(e.target.value)} /></div>
                      <div><Label className="text-xs">Receita exportação direta</Label><Input type="number" value={receitaExportacaoDireta} onChange={(e) => setReceitaExportacaoDireta(e.target.value)} /></div>
                      <div><Label className="text-xs">Ganho renda variável</Label><Input type="number" value={ganhoRendaVariavel} onChange={(e) => setGanhoRendaVariavel(e.target.value)} /></div>
                      <div><Label className="text-xs">Lucro contábil (opcional)</Label><Input type="number" value={lucroContabil} onChange={(e) => setLucroContabil(e.target.value)} /></div>
                      <div><Label className="text-xs">Participação em cotas de tesouraria (opcional)</Label><Input type="number" value={participacaoCotasTesouraria} onChange={(e) => setParticipacaoCotasTesouraria(e.target.value)} /></div>
                      <div>
                        <Label className="text-xs">Inatividade (até 2025)</Label>
                        <select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={inatividade} onChange={(e) => setInatividade(e.target.value)}>
                          <option value="">-- não informar --</option>
                          <option value="1">1 -- Sim</option>
                          <option value="2">2 -- Não</option>
                        </select>
                      </div>
                    </div>

                    <LinhasRepetiveisDefis titulo="Sócios" campos={CAMPOS_SOCIO} linhas={socios} onChange={setSocios} />
                    <LinhasRepetiveisDefis titulo="Comerciais exportadoras (opcional)" campos={CAMPOS_EXPORTADORA} linhas={comerciaisExportadoras} onChange={setComerciaisExportadoras} />
                    <LinhasRepetiveisDefis titulo="Doações para campanha eleitoral (opcional)" campos={CAMPOS_DOACAO} linhas={doacoesCampanhaEleitoral} onChange={setDoacoesCampanhaEleitoral} />

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium">Estabelecimentos</p>
                        <Button type="button" size="sm" variant="outline" onClick={() => setEstabelecimentos((atual) => [...atual, { cnpjCompleto: '' }])}>Adicionar estabelecimento</Button>
                      </div>
                      {estabelecimentos.length === 0 && <p className="text-xs text-muted-foreground">Nenhum estabelecimento adicionado.</p>}
                      {estabelecimentos.map((estabelecimento, indice) => (
                        <EstabelecimentoDefisForm
                          key={indice}
                          estabelecimento={estabelecimento}
                          onChange={(novo) => setEstabelecimentos((atual) => atual.map((e, i) => (i === indice ? novo : e)))}
                          onRemover={() => setEstabelecimentos((atual) => atual.filter((_, i) => i !== indice))}
                        />
                      ))}
                    </div>

                    <div className="space-y-2 rounded-md border p-3">
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={temSituacaoEspecial} onChange={(e) => setTemSituacaoEspecial(e.target.checked)} />
                        Houve situação especial no ano (encerramento, cisão, etc.)
                      </label>
                      {temSituacaoEspecial && (
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <div><Label className="text-xs">Tipo de evento (1 dígito)</Label><Input value={tipoEvento} onChange={(e) => setTipoEvento(e.target.value)} className="w-24" /></div>
                          <div><Label className="text-xs">Data do evento (AAAAMMDD)</Label><Input value={dataEvento} onChange={(e) => setDataEvento(e.target.value)} className="w-32" /></div>
                        </div>
                      )}
                    </div>

                    <div className="space-y-2 rounded-md border p-3">
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={temNaoOptante} onChange={(e) => setTemNaoOptante(e.target.checked)} />
                        Empresa não optante (situação administrativa/judicial)
                      </label>
                      {temNaoOptante && (
                        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                          <div>
                            <Label className="text-xs">Administração tributária</Label>
                            <select className="h-9 w-24 rounded-md border bg-background px-2 text-sm" value={naoOptante.administracaoTributaria} onChange={(e) => setNaoOptante({ ...naoOptante, administracaoTributaria: e.target.value })}>
                              <option value="1">1 -- Federal</option>
                              <option value="2">2 -- Estadual</option>
                              <option value="3">3 -- Municipal</option>
                            </select>
                          </div>
                          <div><Label className="text-xs">UF</Label><Input value={naoOptante.uf} onChange={(e) => setNaoOptante({ ...naoOptante, uf: e.target.value })} className="w-16" /></div>
                          <div><Label className="text-xs">Cód. município</Label><Input value={naoOptante.codigoMunicipio} onChange={(e) => setNaoOptante({ ...naoOptante, codigoMunicipio: e.target.value })} className="w-24" /></div>
                          <div className="min-w-0 flex-1"><Label className="text-xs">Número do processo</Label><Input value={naoOptante.numeroProcesso} onChange={(e) => setNaoOptante({ ...naoOptante, numeroProcesso: e.target.value })} /></div>
                        </div>
                      )}
                    </div>

                    <Button variant="destructive" className="w-full sm:w-auto" onClick={() => { setConfirmacaoAno(''); setDialogTransmitirAberto(true); }}>
                      Transmitir declaração anual
                    </Button>

                    {historicoTransmissao.length > 0 && (
                      <div className="space-y-2 pt-2">
                        <p className="text-xs font-medium text-muted-foreground">Já transmitidas</p>
                        {historicoTransmissao.map((item) => (
                          <div key={item.id} className="flex flex-col gap-2 rounded-md border p-2 text-sm sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0">
                              <p className="break-words">Ano {item.resultado.anoCalendario} -- idDefis {item.resultado.idDefis ?? '-'}</p>
                              <p className="text-xs text-muted-foreground">{formatarDataHora(item.criadoEm)}</p>
                            </div>
                            <div className="flex gap-2">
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

              <TabsContent value="declaracoes">
                <Card className="mt-4 max-w-2xl">
                  <CardContent className="space-y-3 p-4">
                    <Button onClick={consultarDeclaracoes} disabled={consultandoDeclaracoes} className="w-full sm:w-auto">
                      {consultandoDeclaracoes ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                      Consultar declarações
                    </Button>
                    {historicoDeclaracoes.length > 0 && (
                      <div className="space-y-2 pt-2">
                        <p className="text-xs font-medium text-muted-foreground">Já consultadas</p>
                        {historicoDeclaracoes.map((item) => (
                          <div key={item.id} className="rounded-md border p-2 text-sm">
                            <p className="text-xs text-muted-foreground">{formatarDataHora(item.criadoEm)}</p>
                            {(item.resultado.declaracoes ?? []).length === 0 ? (
                              <p className="text-muted-foreground">Nenhuma declaração encontrada.</p>
                            ) : (
                              item.resultado.declaracoes.map((d: any, i: number) => (
                                <div key={i} className="flex flex-col gap-1 py-1 sm:flex-row sm:items-center sm:justify-between">
                                  <span>Ano {d.anoCalendario ?? '-'} -- idDefis {d.idDefis ?? '-'} -- tipo {d.tipo ?? '-'}</span>
                                </div>
                              ))
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="ultima">
                <Card className="mt-4 max-w-2xl">
                  <CardContent className="space-y-3 p-4">
                    <Button onClick={consultarUltima} disabled={consultandoUltima} className="w-full sm:w-auto">
                      {consultandoUltima ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                      Consultar última declaração ({anoCalendario})
                    </Button>
                    {historicoUltima.length > 0 && (
                      <div className="space-y-2 pt-2">
                        <p className="text-xs font-medium text-muted-foreground">Já consultadas</p>
                        {historicoUltima.map((item) => (
                          <div key={item.id} className="flex flex-col gap-2 rounded-md border p-2 text-sm sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <p>Ano {item.resultado.anoCalendario} -- idDefis {item.resultado.idDefis ?? '-'}</p>
                              <p className="text-xs text-muted-foreground">{formatarDataHora(item.criadoEm)}</p>
                            </div>
                            <div className="flex gap-2">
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

              <TabsContent value="porId">
                <Card className="mt-4 max-w-2xl">
                  <CardContent className="space-y-3 p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:gap-2">
                      <div className="min-w-0 flex-1 sm:flex-none">
                        <Label htmlFor="id-defis-busca">idDefis</Label>
                        <Input id="id-defis-busca" value={idDefisBusca} onChange={(e) => setIdDefisBusca(e.target.value)} className="w-full sm:w-48" />
                      </div>
                      <Button onClick={consultarPorId} disabled={consultandoPorId || !idDefisBusca} className="w-full sm:w-auto">
                        {consultandoPorId ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        Consultar
                      </Button>
                    </div>
                    {historicoPorId.length > 0 && (
                      <div className="space-y-2 pt-2">
                        <p className="text-xs font-medium text-muted-foreground">Já consultadas</p>
                        {historicoPorId.map((item) => (
                          <div key={item.id} className="flex flex-col gap-2 rounded-md border p-2 text-sm sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <p>idDefis {item.resultado.idDefis}</p>
                              <p className="text-xs text-muted-foreground">{formatarDataHora(item.criadoEm)}</p>
                            </div>
                            <div className="flex gap-2">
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
            </Tabs>
          </div>

          <BarraAcoesFixaMobile>
            <Button variant="destructive" className="w-full" onClick={() => { setConfirmacaoAno(''); setDialogTransmitirAberto(true); }}>
              Transmitir declaração anual
            </Button>
          </BarraAcoesFixaMobile>
        </>
      )}

      <Dialog open={dialogTransmitirAberto} onOpenChange={setDialogTransmitirAberto}>
        <DialogContent className="max-w-md md:max-w-[85%]">
          <DialogHeader>
            <DialogTitle>Transmitir declaração DEFIS -- ano {anoCalendario}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
              <AlertTriangle className="mr-1 inline h-4 w-4" /> Isso transmite a declaração anual oficial (DEFIS) pra Receita Federal. Não há como desfazer.
              Qualquer declaração pendente de transmissão no mesmo ano-calendário será substituída. Confira os dados antes de prosseguir.
            </p>
            <div className="rounded-md border p-3 text-sm">
              <p>{socios.length} sócio(s), {estabelecimentos.length} estabelecimento(s)</p>
            </div>
            <div>
              <Label htmlFor="confirmacao-ano-defis">Digite o ano ({anoCalendario}) pra confirmar</Label>
              <Input id="confirmacao-ano-defis" value={confirmacaoAno} onChange={(e) => setConfirmacaoAno(e.target.value)} className="w-32" />
            </div>
            <Button variant="destructive" disabled={confirmacaoAno !== anoCalendario || transmitindo} className="w-full" onClick={confirmarTransmissao}>
              {transmitindo ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Confirmar transmissão
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </LayoutPrincipal>
  );
}
