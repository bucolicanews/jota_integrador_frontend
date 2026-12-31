import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Loader2, BadgeDollarSign, Undo2, XCircle, History, Link2, Copy, FileStack, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  obterContaReceber,
  registrarRecebimento,
  listarRecebimentosDaParcela,
  estornarRecebimento,
  cancelarContaReceber,
  excluirContaReceber,
} from '../../servicos/contasAReceber';
import { gerarLinkPagamento, listarLinksPagamento } from '../../servicos/pagamentosParcela';
import { showError, showSuccess } from '../../utils/toast';

const formatarMoeda = (valor: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor ?? 0);
const formatarData = (iso: string) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR') : '—');
const hoje = () => new Date().toISOString().slice(0, 10);

const ROTULO_STATUS: Record<string, { texto: string; variante: 'success' | 'warning' | 'secondary' | 'destructive' }> = {
  aberta: { texto: 'Aberta', variante: 'secondary' },
  parcial: { texto: 'Parcial', variante: 'warning' },
  paga: { texto: 'Recebida', variante: 'success' },
  cancelada: { texto: 'Cancelada', variante: 'destructive' },
};

interface Conta {
  id: string;
  codigo: string;
  nome: string;
}

interface DetalheContaReceberDialogProps {
  empresaId: string;
  contaId: string | null;
  contasCaixaBanco: Conta[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMudou: () => void;
}

export default function DetalheContaReceberDialog({ empresaId, contaId, contasCaixaBanco, open, onOpenChange, onMudou }: DetalheContaReceberDialogProps) {
  const navigate = useNavigate();
  const [conta, setConta] = useState<any | null>(null);
  const [carregando, setCarregando] = useState(false);

  const [parcelaParaReceber, setParcelaParaReceber] = useState<any | null>(null);
  const [valorRecebido, setValorRecebido] = useState('');
  const [dataRecebimento, setDataRecebimento] = useState(hoje());
  const [contaBancariaId, setContaBancariaId] = useState('');
  const [salvandoRecebimento, setSalvandoRecebimento] = useState(false);

  const [parcelaParaHistorico, setParcelaParaHistorico] = useState<any | null>(null);
  const [recebimentos, setRecebimentos] = useState<any[]>([]);
  const [carregandoRecebimentos, setCarregandoRecebimentos] = useState(false);
  const [motivoEstorno, setMotivoEstorno] = useState<Record<string, string>>({});
  const [estornando, setEstornando] = useState<string | null>(null);

  const [cancelando, setCancelando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);

  const [parcelaParaLink, setParcelaParaLink] = useState<any | null>(null);
  const [linksDaParcela, setLinksDaParcela] = useState<any[]>([]);
  const [carregandoLinks, setCarregandoLinks] = useState(false);
  const [gerandoLink, setGerandoLink] = useState(false);
  const [erroLink, setErroLink] = useState<string | null>(null);

  function carregar() {
    if (!open || !contaId) return;
    setCarregando(true);
    obterContaReceber(empresaId, contaId)
      .then(setConta)
      .catch((erro) => showError(erro.message))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, [open, contaId, empresaId]);

  function abrirRecebimento(parcela: any) {
    const restante = Math.round((parcela.valorParcela - parcela.valorRecebido) * 100) / 100;
    setParcelaParaReceber(parcela);
    setValorRecebido(String(restante));
    setDataRecebimento(hoje());
    setContaBancariaId(contasCaixaBanco[0]?.id ?? '');
  }

  async function confirmarRecebimento() {
    if (!parcelaParaReceber || !contaBancariaId || !valorRecebido) {
      showError('Preencha conta bancária e valor.');
      return;
    }
    setSalvandoRecebimento(true);
    try {
      await registrarRecebimento(empresaId, parcelaParaReceber.id, {
        contaBancariaId,
        valorRecebido: Number(valorRecebido),
        dataRecebimento,
      });
      showSuccess('Recebimento registrado.');
      setParcelaParaReceber(null);
      carregar();
      onMudou();
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível registrar o recebimento');
    } finally {
      setSalvandoRecebimento(false);
    }
  }

  function abrirLink(parcela: any) {
    setParcelaParaLink(parcela);
    setErroLink(null);
    carregarLinks(parcela.id);
  }

  function carregarLinks(parcelaId: string) {
    setCarregandoLinks(true);
    listarLinksPagamento(empresaId, parcelaId)
      .then(setLinksDaParcela)
      .catch((erro: any) => setErroLink(erro.message))
      .finally(() => setCarregandoLinks(false));
  }

  async function aoGerarLink() {
    if (!parcelaParaLink) return;
    setGerandoLink(true);
    setErroLink(null);
    try {
      await gerarLinkPagamento(empresaId, parcelaParaLink.id);
      showSuccess('Link de pagamento gerado.');
      carregarLinks(parcelaParaLink.id);
    } catch (erro: any) {
      setErroLink(erro.message ?? 'Não foi possível gerar o link de pagamento');
    } finally {
      setGerandoLink(false);
    }
  }

  function copiarLink(tokenPagamento: string) {
    navigator.clipboard.writeText(`${window.location.origin}/pagar/${tokenPagamento}`);
    showSuccess('Link copiado.');
  }

  function abrirHistorico(parcela: any) {
    setParcelaParaHistorico(parcela);
    setCarregandoRecebimentos(true);
    listarRecebimentosDaParcela(empresaId, parcela.id)
      .then(setRecebimentos)
      .catch((erro) => showError(erro.message))
      .finally(() => setCarregandoRecebimentos(false));
  }

  async function confirmarEstorno(recebimentoId: string) {
    const motivo = motivoEstorno[recebimentoId]?.trim();
    if (!motivo || motivo.length < 2) {
      showError('Informe o motivo do estorno (mínimo 2 caracteres).');
      return;
    }
    setEstornando(recebimentoId);
    try {
      await estornarRecebimento(empresaId, recebimentoId, motivo);
      showSuccess('Recebimento estornado.');
      if (parcelaParaHistorico) abrirHistorico(parcelaParaHistorico);
      carregar();
      onMudou();
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível estornar o recebimento');
    } finally {
      setEstornando(null);
    }
  }

  async function aoCancelarConta() {
    if (!contaId) return;
    setCancelando(true);
    try {
      await cancelarContaReceber(empresaId, contaId);
      showSuccess('Conta cancelada.');
      carregar();
      onMudou();
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível cancelar a conta');
    } finally {
      setCancelando(false);
    }
  }

  async function aoExcluirConta() {
    if (!contaId) return;
    setExcluindo(true);
    try {
      await excluirContaReceber(empresaId, contaId);
      showSuccess('Conta a receber excluída.');
      onOpenChange(false);
      onMudou();
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível excluir a conta');
    } finally {
      setExcluindo(false);
    }
  }

  function aoGerarNota() {
    if (!conta || !contaId) return;
    const parametros = new URLSearchParams({
      contaReceberId: contaId,
      clienteNome: conta.clienteNome ?? '',
      valorServico: String(conta.valorTotal ?? ''),
    });
    navigate(`/nfse-emitidas?${parametros.toString()}`);
  }

  const progresso = conta && conta.valorTotal > 0 ? Math.round((conta.valorRecebido / conta.valorTotal) * 100) : 0;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md md:max-w-[85%]">
          <DialogHeader>
            <DialogTitle>Detalhes da conta a receber</DialogTitle>
            {conta && (
              <DialogDescription>
                {conta.descricao} — <span className="font-medium text-foreground">{conta.clienteNome}</span>
              </DialogDescription>
            )}
          </DialogHeader>

          {carregando ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : conta ? (
            <div className="space-y-4">
              <Card>
                <CardContent className="space-y-2 pt-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Progresso de recebimento</span>
                    <span className="text-sm font-bold text-primary">{progresso}%</span>
                  </div>
                  <Progress value={progresso} className="h-2" />
                  <div className="grid grid-cols-3 gap-3 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">Total</p>
                      <p className="font-medium">{formatarMoeda(conta.valorTotal)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-green-600">Recebido</p>
                      <p className="font-medium text-green-600">{formatarMoeda(conta.valorRecebido)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Restante</p>
                      <p className="font-medium">{formatarMoeda(conta.valorTotal - conta.valorRecebido)}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="max-h-[45vh] overflow-y-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[50px]">Nº</TableHead>
                      <TableHead className="w-[100px]">Vencimento</TableHead>
                      <TableHead className="w-[100px] text-right">Valor</TableHead>
                      <TableHead className="w-[100px] text-right">Recebido</TableHead>
                      <TableHead className="w-[90px]">Status</TableHead>
                      <TableHead className="w-[140px] text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {conta.parcelas.map((p: any) => (
                      <TableRow key={p.id} className={cn(p.status === 'paga' && 'bg-green-500/5', p.status === 'cancelada' && 'opacity-60')}>
                        <TableCell className="font-medium">{p.numeroParcela}</TableCell>
                        <TableCell className="text-xs">{formatarData(p.dataVencimento)}</TableCell>
                        <TableCell className="text-right font-mono text-sm">{formatarMoeda(p.valorParcela)}</TableCell>
                        <TableCell className="text-right font-mono text-sm">{formatarMoeda(p.valorRecebido)}</TableCell>
                        <TableCell>
                          <Badge variant={ROTULO_STATUS[p.status].variante}>{ROTULO_STATUS[p.status].texto}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            {(p.status === 'aberta' || p.status === 'parcial') && (
                              <>
                                <Button size="sm" variant="outline" className="h-8" onClick={() => abrirRecebimento(p)} title="Registrar recebimento manual">
                                  <BadgeDollarSign className="h-3.5 w-3.5" />
                                </Button>
                                <Button size="sm" variant="outline" className="h-8" onClick={() => abrirLink(p)} title="Gerar link de pagamento (PagBank)">
                                  <Link2 className="h-3.5 w-3.5" />
                                </Button>
                              </>
                            )}
                            {p.valorRecebido > 0 && (
                              <Button size="sm" variant="ghost" className="h-8" onClick={() => abrirHistorico(p)} title="Histórico de recebimentos">
                                <History className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {conta.notaFiscalEmitidaId ? (
                  <Badge variant="secondary" className="gap-1">
                    <FileStack className="h-3 w-3" /> NFS-e já gerada
                  </Badge>
                ) : (
                  conta.status !== 'cancelada' && (
                    <Button variant="outline" size="sm" onClick={aoGerarNota}>
                      <FileStack className="mr-2 h-4 w-4" /> Gerar nota (NFS-e)
                    </Button>
                  )
                )}
              </div>

              {conta.status !== 'cancelada' && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" size="sm" disabled={conta.valorRecebido > 0 || cancelando}>
                      <XCircle className="mr-2 h-4 w-4" /> Cancelar conta
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Cancelar esta conta a receber?</AlertDialogTitle>
                      <AlertDialogDescription>Essa ação não pode ser desfeita.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Voltar</AlertDialogCancel>
                      <AlertDialogAction onClick={aoCancelarConta}>{cancelando ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirmar cancelamento'}</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
              {conta.valorRecebido > 0 && conta.status !== 'cancelada' && (
                <p className="text-xs text-muted-foreground">Estorne todos os recebimentos antes de cancelar esta conta.</p>
              )}

              {conta.status === 'cancelada' && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" size="sm" disabled={excluindo}>
                      <Trash2 className="mr-2 h-4 w-4" /> Excluir conta
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Excluir esta conta a receber?</AlertDialogTitle>
                      <AlertDialogDescription>Remove a conta e as parcelas permanentemente. Essa ação não pode ser desfeita.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Voltar</AlertDialogCancel>
                      <AlertDialogAction onClick={aoExcluirConta}>{excluindo ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirmar exclusão'}</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={parcelaParaReceber !== null} onOpenChange={(o) => !o && setParcelaParaReceber(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Registrar recebimento</DialogTitle>
            {parcelaParaReceber && <DialogDescription>Parcela {parcelaParaReceber.numeroParcela} — restante {formatarMoeda(parcelaParaReceber.valorParcela - parcelaParaReceber.valorRecebido)}</DialogDescription>}
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Conta bancária *</Label>
              <select value={contaBancariaId} onChange={(e) => setContaBancariaId(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                {contasCaixaBanco.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.codigo} — {c.nome}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Valor recebido *</Label>
                <Input type="number" step="0.01" min="0.01" value={valorRecebido} onChange={(e) => setValorRecebido(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Data *</Label>
                <Input type="date" value={dataRecebimento} onChange={(e) => setDataRecebimento(e.target.value)} />
              </div>
            </div>
            <Button className="w-full" onClick={confirmarRecebimento} disabled={salvandoRecebimento || contasCaixaBanco.length === 0}>
              {salvandoRecebimento && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirmar recebimento
            </Button>
            {contasCaixaBanco.length === 0 && <p className="text-xs text-destructive">Nenhuma conta marcada como Caixa/Banco no Plano de Contas.</p>}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={parcelaParaHistorico !== null} onOpenChange={(o) => !o && setParcelaParaHistorico(null)}>
        <DialogContent className="max-w-md md:max-w-[70%]">
          <DialogHeader>
            <DialogTitle>Histórico de recebimentos</DialogTitle>
            {parcelaParaHistorico && <DialogDescription>Parcela {parcelaParaHistorico.numeroParcela}</DialogDescription>}
          </DialogHeader>
          {carregandoRecebimentos ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
            </div>
          ) : (
            <div className="space-y-2">
              {recebimentos.length === 0 && <p className="text-sm text-muted-foreground">Nenhum recebimento registrado.</p>}
              {recebimentos.map((rc) => (
                <div key={rc.id} className={cn('flex items-center justify-between gap-2 rounded-md border p-2', rc.estornado && 'opacity-50')}>
                  <div className="text-sm">
                    <p className="font-medium">{formatarMoeda(rc.valorRecebido)}</p>
                    <p className="text-xs text-muted-foreground">{formatarData(rc.dataRecebimento)}</p>
                  </div>
                  {rc.estornado ? (
                    <Badge variant="destructive">Estornado</Badge>
                  ) : (
                    <div className="flex items-center gap-1">
                      <Input
                        placeholder="Motivo do estorno"
                        className="h-8 w-40 text-xs"
                        value={motivoEstorno[rc.id] ?? ''}
                        onChange={(e) => setMotivoEstorno((prev) => ({ ...prev, [rc.id]: e.target.value }))}
                      />
                      <Button size="sm" variant="ghost" className="h-8" onClick={() => confirmarEstorno(rc.id)} disabled={estornando === rc.id}>
                        {estornando === rc.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Undo2 className="h-3.5 w-3.5" />}
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={parcelaParaLink !== null} onOpenChange={(o) => !o && setParcelaParaLink(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Link de pagamento</DialogTitle>
            {parcelaParaLink && (
              <DialogDescription>
                Parcela {parcelaParaLink.numeroParcela} — restante {formatarMoeda(parcelaParaLink.valorParcela - parcelaParaLink.valorRecebido)}
              </DialogDescription>
            )}
          </DialogHeader>
          <div className="space-y-3">
            {erroLink && <p className="text-sm text-destructive">{erroLink}</p>}

            {carregandoLinks ? (
              <div className="flex justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              </div>
            ) : (
              <div className="space-y-2">
                {linksDaParcela.length === 0 && <p className="text-sm text-muted-foreground">Nenhum link gerado ainda pra esta parcela.</p>}
                {linksDaParcela.map((link) => (
                  <div key={link.id} className="space-y-2 rounded-md border p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">{formatarMoeda(link.valor)}</p>
                      <Badge variant={link.status === 'pago' ? 'success' : link.status === 'falhou' ? 'destructive' : 'secondary'}>
                        {link.status === 'pago' ? 'Pago' : link.status === 'falhou' ? 'Falhou' : 'Pendente'}
                      </Badge>
                    </div>
                    {link.status === 'pendente' && (
                      <div className="flex items-center gap-2">
                        <Input readOnly value={`${window.location.origin}/pagar/${link.tokenPagamento}`} className="h-8 text-xs" />
                        <Button size="sm" variant="ghost" className="h-8" onClick={() => copiarLink(link.tokenPagamento)}>
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <Button className="w-full" onClick={aoGerarLink} disabled={gerandoLink}>
              {gerandoLink && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Gerar link de pagamento
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
