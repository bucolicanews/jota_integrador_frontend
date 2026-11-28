import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileStack, Loader2, PlusCircle, Printer, Send, XCircle } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  listarNfseEmitidas,
  criarRascunhoNfse,
  transmitirNfse,
  cancelarNfse,
  listarSeriesNfse,
  listarServicosFiscais,
} from '../servicos/nfseEmitidas';
import { vincularNotaFiscalEmitida } from '../servicos/contasAReceber';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import { showError, showSuccess } from '../utils/toast';

const formatarMoeda = (valor: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor ?? 0);
const formatarData = (iso: string) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR') : '—');
const formatarCompetencia = (iso: string) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR', { month: '2-digit', year: 'numeric' }) : '—');

const ROTULO_SITUACAO: Record<string, { texto: string; variante: 'success' | 'warning' | 'secondary' | 'destructive' }> = {
  rascunho: { texto: 'Rascunho (pendente)', variante: 'warning' },
  falha_transmissao: { texto: 'Falha na transmissão', variante: 'destructive' },
  emitida: { texto: 'Emitida', variante: 'success' },
  cancelada: { texto: 'Cancelada', variante: 'secondary' },
  substituida: { texto: 'Substituída', variante: 'secondary' },
  conciliada_externamente: { texto: 'Conciliada (portal)', variante: 'secondary' },
};

function montarHtmlImpressao(nota: any): string {
  const tomador = nota.tomadorNome || nota.tomadorCnpj || nota.tomadorCpf || '—';
  const linha = (rotulo: string, valor: string) =>
    `<tr><td style="padding:2mm;border-bottom:1px solid #ddd;font-size:9pt;color:#666;width:40%">${rotulo}</td><td style="padding:2mm;border-bottom:1px solid #ddd;font-size:10pt;font-weight:bold">${valor}</td></tr>`;

  return `<!DOCTYPE html><html><head><title>NFS-e pendente -- série ${nota.serie} nº ${nota.numeroDps}</title>
    <style>@page { size: A4 portrait; margin: 12mm; } body { font-family: Arial, sans-serif; margin: 0; }
      .cabecalho { text-align: center; border-bottom: 2px solid #000; padding-bottom: 3mm; margin-bottom: 5mm; }
      .cabecalho h1 { font-size: 13pt; margin: 0 0 1mm; } .cabecalho p { font-size: 8pt; color: #666; margin: 0; }
      table { width: 100%; border-collapse: collapse; }</style>
    </head><body>
      <div class="cabecalho">
        <h1>Dados para preenchimento manual no Portal Nacional NFS-e</h1>
        <p>Nota ainda não transmitida pelo sistema (${ROTULO_SITUACAO[nota.situacao]?.texto ?? nota.situacao}) -- gerado em ${new Date().toLocaleString('pt-BR')}</p>
      </div>
      <table>
        ${linha('Série / Número DPS', `${nota.serie} / ${nota.numeroDps}`)}
        ${linha('Competência', formatarCompetencia(nota.dataCompetencia))}
        ${linha('Tomador', tomador)}
        ${linha('CNPJ/CPF do tomador', nota.tomadorCnpj || nota.tomadorCpf || '—')}
        ${linha('Código de tributação nacional (cTribNac)', nota.codigoTributacaoNacional)}
        ${linha('Valor do serviço', formatarMoeda(nota.valorServico))}
        ${linha('ISS aproximado (calculado por nós -- confirmar no portal)', formatarMoeda(nota.valorIss))}
        ${nota.errosTransmissao ? linha('Erro na última tentativa de transmissão', JSON.stringify(nota.errosTransmissao)) : ''}
      </table>
    </body></html>`;
}

export default function NfseEmitidas() {
  const { empresaId } = useEmpresaAtiva();
  const [searchParams] = useSearchParams();
  const contaReceberId = searchParams.get('contaReceberId');

  const [notas, setNotas] = useState<any[]>([]);
  const [series, setSeries] = useState<any[]>([]);
  const [servicosFiscais, setServicosFiscais] = useState<any[]>([]);
  const [carregando, setCarregando] = useState(false);

  const [dialogFormAberto, setDialogFormAberto] = useState(Boolean(contaReceberId));
  const [salvandoForm, setSalvandoForm] = useState(false);
  const [form, setForm] = useState({
    serie: '',
    codigoTributacaoNacional: '',
    dataCompetencia: new Date().toISOString().slice(0, 10),
    valorServico: searchParams.get('valorServico') ?? '',
    tomadorCnpj: '',
    tomadorCpf: '',
    tomadorNome: searchParams.get('clienteNome') ?? '',
  });

  const [notaParaCancelar, setNotaParaCancelar] = useState<any | null>(null);
  const [codigoMotivoCancelar, setCodigoMotivoCancelar] = useState<'1' | '2' | '9'>('1');
  const [motivoCancelar, setMotivoCancelar] = useState('');
  const [cancelando, setCancelando] = useState(false);
  const [transmitindoId, setTransmitindoId] = useState<string | null>(null);

  const [filtroCompetencia, setFiltroCompetencia] = useState('');
  const [filtroNumero, setFiltroNumero] = useState('');
  const [filtroCliente, setFiltroCliente] = useState('');
  const [apenasPendentes, setApenasPendentes] = useState(false);

  function carregar() {
    if (!empresaId) return;
    setCarregando(true);
    Promise.all([listarNfseEmitidas(empresaId), listarSeriesNfse(empresaId), listarServicosFiscais(empresaId)])
      .then(([listaNotas, listaSeries, listaServicos]) => {
        setNotas(listaNotas);
        setSeries(listaSeries);
        setServicosFiscais(listaServicos);
        setForm((f) => ({ ...f, serie: f.serie || listaSeries[0]?.serie || '', codigoTributacaoNacional: f.codigoTributacaoNacional || listaServicos[0]?.codigoTributacaoNacional || '' }));
      })
      .catch((erro) => showError(erro.message))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, [empresaId]);

  const notasFiltradas = useMemo(() => {
    return notas.filter((n) => {
      if (apenasPendentes && n.situacao !== 'rascunho' && n.situacao !== 'falha_transmissao') return false;
      if (filtroCompetencia && !n.dataCompetencia?.startsWith(filtroCompetencia)) return false;
      if (filtroNumero && String(n.numeroDps) !== filtroNumero && !n.numeroNfse?.includes(filtroNumero)) return false;
      if (filtroCliente && !(n.tomadorNome ?? '').toLowerCase().includes(filtroCliente.toLowerCase())) return false;
      return true;
    });
  }, [notas, apenasPendentes, filtroCompetencia, filtroNumero, filtroCliente]);

  async function aoSalvarRascunho() {
    if (!empresaId) return;
    if (!form.serie || !form.codigoTributacaoNacional || !form.valorServico) {
      showError('Preencha série, serviço fiscal e valor.');
      return;
    }
    setSalvandoForm(true);
    try {
      const nota = await criarRascunhoNfse(empresaId, {
        serie: form.serie,
        codigoTributacaoNacional: form.codigoTributacaoNacional,
        dataCompetencia: form.dataCompetencia,
        valorServico: Number(form.valorServico),
        tomadorCnpj: form.tomadorCnpj || null,
        tomadorCpf: form.tomadorCpf || null,
        tomadorNome: form.tomadorNome || null,
      });
      if (contaReceberId) {
        try {
          await vincularNotaFiscalEmitida(empresaId, contaReceberId, nota.id);
        } catch (erroVinculo: any) {
          showError(erroVinculo.message ?? 'Rascunho criado, mas falhou ao vincular à conta a receber');
        }
      }
      showSuccess('Rascunho de NFS-e criado. Transmita quando o credenciamento estiver liberado.');
      setDialogFormAberto(false);
      carregar();
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível criar o rascunho');
    } finally {
      setSalvandoForm(false);
    }
  }

  async function aoTransmitir(id: string) {
    if (!empresaId) return;
    setTransmitindoId(id);
    try {
      await transmitirNfse(empresaId, id);
      showSuccess('NFS-e transmitida com sucesso.');
      carregar();
    } catch (erro: any) {
      showError(erro.message ?? 'Falha ao transmitir -- veja os erros na nota');
      carregar();
    } finally {
      setTransmitindoId(null);
    }
  }

  async function confirmarCancelamento() {
    if (!empresaId || !notaParaCancelar) return;
    if (motivoCancelar.trim().length < 5) {
      showError('Descreva o motivo (mínimo 5 caracteres).');
      return;
    }
    setCancelando(true);
    try {
      await cancelarNfse(empresaId, notaParaCancelar.id, codigoMotivoCancelar, motivoCancelar);
      showSuccess('NFS-e cancelada.');
      setNotaParaCancelar(null);
      setMotivoCancelar('');
      carregar();
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível cancelar a NFS-e');
    } finally {
      setCancelando(false);
    }
  }

  function aoImprimir(nota: any) {
    const janela = window.open('', '_blank', 'width=800,height=600');
    if (!janela) {
      showError('Popup bloqueado! Permita popups para imprimir.');
      return;
    }
    janela.document.write(montarHtmlImpressao(nota));
    janela.document.close();
    setTimeout(() => {
      try {
        janela.focus();
        janela.print();
      } catch {
        // impressão cancelada pelo usuário -- não é erro
      }
    }, 500);
  }

  if (!empresaId) return null;

  return (
    <LayoutPrincipal>
      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="flex items-center text-2xl font-bold md:text-3xl">
          <FileStack className="mr-2 h-6 w-6" /> Emissão de NFS-e
        </h1>
        <Button onClick={() => setDialogFormAberto(true)}>
          <PlusCircle className="mr-2 h-4 w-4" /> Gerar nota
        </Button>
      </div>

      <p className="mb-4 text-sm text-muted-foreground">
        Toda nota é criada primeiro como rascunho (sem chave de acesso). Transmitir ao governo é sempre uma ação manual separada --
        enquanto o credenciamento não libera, use "Imprimir" pra orientar o preenchimento manual no Portal Nacional NFS-e.
      </p>

      <div className="mb-4 flex flex-wrap items-end gap-2">
        <div>
          <Label className="text-xs">Competência</Label>
          <Input type="month" value={filtroCompetencia} onChange={(e) => setFiltroCompetencia(e.target.value)} className="h-9 w-36" />
        </div>
        <div>
          <Label className="text-xs">Número</Label>
          <Input value={filtroNumero} onChange={(e) => setFiltroNumero(e.target.value)} className="h-9 w-32" />
        </div>
        <div>
          <Label className="text-xs">Cliente</Label>
          <Input value={filtroCliente} onChange={(e) => setFiltroCliente(e.target.value)} className="h-9 w-48" />
        </div>
        <Button variant={apenasPendentes ? 'default' : 'outline'} size="sm" className="h-9" onClick={() => setApenasPendentes((v) => !v)}>
          Só pendentes (rascunho/falha)
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {carregando ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Série/Número</TableHead>
                    <TableHead>Competência</TableHead>
                    <TableHead>Tomador</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                    <TableHead>Situação</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {notasFiltradas.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                        Nenhuma NFS-e encontrada.
                      </TableCell>
                    </TableRow>
                  ) : (
                    notasFiltradas.map((n) => (
                      <TableRow key={n.id}>
                        <TableCell className="font-medium">
                          {n.serie}/{n.numeroDps}
                          {n.numeroNfse && <span className="ml-1 text-xs text-muted-foreground">(NFS-e {n.numeroNfse})</span>}
                        </TableCell>
                        <TableCell className="text-xs">{formatarCompetencia(n.dataCompetencia)}</TableCell>
                        <TableCell className="text-sm">{n.tomadorNome || n.tomadorCnpj || n.tomadorCpf || '—'}</TableCell>
                        <TableCell className="text-right font-mono text-sm">{formatarMoeda(n.valorServico)}</TableCell>
                        <TableCell>
                          <Badge variant={ROTULO_SITUACAO[n.situacao]?.variante ?? 'secondary'}>{ROTULO_SITUACAO[n.situacao]?.texto ?? n.situacao}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            {(n.situacao === 'rascunho' || n.situacao === 'falha_transmissao') && (
                              <>
                                <Button size="sm" variant="outline" className="h-8" onClick={() => aoImprimir(n)} title="Imprimir dados pra preenchimento manual">
                                  <Printer className="h-3.5 w-3.5" />
                                </Button>
                                <Button size="sm" variant="default" className="h-8" onClick={() => aoTransmitir(n.id)} disabled={transmitindoId === n.id} title="Transmitir ao ADN">
                                  {transmitindoId === n.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                                </Button>
                              </>
                            )}
                            {n.situacao === 'emitida' && (
                              <Button size="sm" variant="destructive" className="h-8" onClick={() => setNotaParaCancelar(n)} title="Cancelar">
                                <XCircle className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogFormAberto} onOpenChange={setDialogFormAberto}>
        <DialogContent className="max-w-md md:max-w-[70%]">
          <DialogHeader>
            <DialogTitle>Gerar nota (NFS-e)</DialogTitle>
            <DialogDescription>Cria só o rascunho -- transmitir ao governo é uma ação separada, depois.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Série *</Label>
              <select value={form.serie} onChange={(e) => setForm((f) => ({ ...f, serie: e.target.value }))} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="">Selecione...</option>
                {series.map((s) => (
                  <option key={s.id} value={s.serie}>
                    {s.serie}
                  </option>
                ))}
              </select>
              {series.length === 0 && <p className="text-xs text-destructive">Nenhuma série cadastrada ainda.</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Serviço fiscal *</Label>
              <select
                value={form.codigoTributacaoNacional}
                onChange={(e) => setForm((f) => ({ ...f, codigoTributacaoNacional: e.target.value }))}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Selecione...</option>
                {servicosFiscais.map((s) => (
                  <option key={s.id} value={s.codigoTributacaoNacional}>
                    {s.codigoTributacaoNacional} — {s.descricao} ({s.aliquotaIss}%)
                  </option>
                ))}
              </select>
              {servicosFiscais.length === 0 && <p className="text-xs text-destructive">Nenhum serviço fiscal cadastrado ainda.</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Competência *</Label>
              <Input type="date" value={form.dataCompetencia} onChange={(e) => setForm((f) => ({ ...f, dataCompetencia: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Valor do serviço *</Label>
              <Input type="number" step="0.01" min="0.01" value={form.valorServico} onChange={(e) => setForm((f) => ({ ...f, valorServico: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>CNPJ do tomador</Label>
              <Input value={form.tomadorCnpj} onChange={(e) => setForm((f) => ({ ...f, tomadorCnpj: e.target.value, tomadorCpf: '' }))} />
            </div>
            <div className="space-y-1.5">
              <Label>CPF do tomador</Label>
              <Input value={form.tomadorCpf} onChange={(e) => setForm((f) => ({ ...f, tomadorCpf: e.target.value, tomadorCnpj: '' }))} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Nome do tomador</Label>
              <Input value={form.tomadorNome} onChange={(e) => setForm((f) => ({ ...f, tomadorNome: e.target.value }))} />
            </div>
          </div>
          <Button className="w-full" onClick={aoSalvarRascunho} disabled={salvandoForm}>
            {salvandoForm && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Criar rascunho
          </Button>
        </DialogContent>
      </Dialog>

      <AlertDialog open={notaParaCancelar !== null} onOpenChange={(o) => !o && setNotaParaCancelar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar NFS-e {notaParaCancelar?.serie}/{notaParaCancelar?.numeroDps}?</AlertDialogTitle>
            <AlertDialogDescription>Essa ação gera um evento de cancelamento no ADN -- não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Motivo</Label>
              <select
                value={codigoMotivoCancelar}
                onChange={(e) => setCodigoMotivoCancelar(e.target.value as '1' | '2' | '9')}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="1">Erro na emissão</option>
                <option value="2">Serviço não prestado</option>
                <option value="9">Outros</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Descrição *</Label>
              <Input value={motivoCancelar} onChange={(e) => setMotivoCancelar(e.target.value)} placeholder="Descreva o motivo (mín. 5 caracteres)" />
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarCancelamento} disabled={cancelando}>
              {cancelando ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirmar cancelamento'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </LayoutPrincipal>
  );
}
