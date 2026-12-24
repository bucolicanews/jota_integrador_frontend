import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Loader2, PlusCircle, ShieldCheck, Edit, Trash2, History } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import FormLicenca from '../components/licencas/FormLicenca';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import { listarLicencas, excluirLicenca, listarGeracoesLicenca, obterDashboardLicencas } from '../servicos/licencas';
import { showError, showSuccess } from '../utils/toast';

const STATUS_DASHBOARD = [
  { chave: 'ativas', rotulo: 'Ativas', variante: 'secondary' as const },
  { chave: 'atrasadas', rotulo: 'Atrasadas', variante: 'destructive' as const },
  { chave: 'emAndamento', rotulo: 'Em Andamento', variante: 'warning' as const },
  { chave: 'concluidas', rotulo: 'Concluídas', variante: 'success' as const },
];

const ROTULO_FREQUENCIA: Record<string, string> = {
  mensal: 'Mensal',
  bimestral: 'Bimestral',
  trimestral: 'Trimestral',
  semestral: 'Semestral',
  anual: 'Anual',
  personalizada: 'Personalizada',
};

const formatarData = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR');

export default function Licencas() {
  const { empresaId } = useEmpresaAtiva();
  const [searchParams] = useSearchParams();
  const [licencas, setLicencas] = useState<any[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [dialogAberto, setDialogAberto] = useState(false);
  const [licencaParaEditar, setLicencaParaEditar] = useState<any | null>(null);
  const [excluindo, setExcluindo] = useState<string | null>(null);
  const [licencaParaHistorico, setLicencaParaHistorico] = useState<any | null>(null);
  const [geracoes, setGeracoes] = useState<any[]>([]);
  const [carregandoGeracoes, setCarregandoGeracoes] = useState(false);

  const [dashboard, setDashboard] = useState<any[]>([]);
  const [anoSelecionado, setAnoSelecionado] = useState<number>(() => new Date().getFullYear());
  const [statusSelecionado, setStatusSelecionado] = useState(() => {
    const status = searchParams.get('status');
    return STATUS_DASHBOARD.some((s) => s.chave === status) ? status! : 'ativas';
  });

  function carregar() {
    if (!empresaId) return;
    setCarregando(true);
    listarLicencas(empresaId)
      .then(setLicencas)
      .catch((erro) => showError(erro.message))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, [empresaId]);

  useEffect(() => {
    if (!empresaId) return;
    obterDashboardLicencas(empresaId)
      .then((linhas: any[]) => {
        setDashboard(linhas);
        const anoAtual = new Date().getFullYear();
        setAnoSelecionado((atual) => {
          if (atual && linhas.some((l) => l.ano === atual)) return atual;
          if (linhas.some((l) => l.ano === anoAtual)) return anoAtual;
          return linhas[linhas.length - 1]?.ano ?? anoAtual;
        });
      })
      .catch(() => {});
  }, [empresaId]);

  const linhaAnoAtual = dashboard.find((l) => l.ano === anoSelecionado) ?? { ativas: 0, atrasadas: 0, emAndamento: 0, concluidas: 0 };
  // Select sempre mostra pelo menos o ano selecionado -- dashboard vazio (empresa sem
  // licença ainda, ou endpoint novo esperando restart do backend) não pode esconder a aba.
  const anosDisponiveis = [...new Set([...dashboard.map((l) => l.ano), anoSelecionado])].sort((a, b) => a - b);

  async function aoExcluir(id: string) {
    setExcluindo(id);
    try {
      await excluirLicenca(empresaId!, id);
      showSuccess('Licença excluída.');
      carregar();
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível excluir a licença');
    } finally {
      setExcluindo(null);
    }
  }

  function abrirHistorico(licenca: any) {
    setLicencaParaHistorico(licenca);
    setCarregandoGeracoes(true);
    listarGeracoesLicenca(empresaId!, licenca.id)
      .then(setGeracoes)
      .catch((erro) => showError(erro.message))
      .finally(() => setCarregandoGeracoes(false));
  }

  if (!empresaId) return null;

  return (
    <LayoutPrincipal>
      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="flex items-center text-2xl font-bold md:text-3xl">
          <ShieldCheck className="mr-2 h-6 w-6" /> Licenças
        </h1>
        <Button
          onClick={() => {
            setLicencaParaEditar(null);
            setDialogAberto(true);
          }}
          className="w-full sm:w-auto"
        >
          <PlusCircle className="mr-2 h-4 w-4" /> Nova licença
        </Button>
      </div>

      <p className="mb-4 text-sm text-muted-foreground">
        Tarefa recorrente com vencimento (alvará, licença sanitária, etc.) -- o sistema gera automaticamente a tarefa de cada ciclo e avisa antes do vencimento.
      </p>

      <div className="mb-4 space-y-2">
        <Select value={String(anoSelecionado)} onValueChange={(v) => setAnoSelecionado(Number(v))}>
          <SelectTrigger className="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {anosDisponiveis.map((ano) => (
              <SelectItem key={ano} value={String(ano)}>
                {ano}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Tabs value={statusSelecionado} onValueChange={setStatusSelecionado}>
          <TabsList className="flex h-auto flex-wrap gap-1">
            {STATUS_DASHBOARD.map((status) => (
              <TabsTrigger key={status.chave} value={status.chave} className="gap-1.5">
                {status.rotulo}
                <Badge variant={status.variante} className="ml-1">
                  {linhaAnoAtual[status.chave] ?? 0}
                </Badge>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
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
                    <TableHead>Nome</TableHead>
                    <TableHead>Frequência</TableHead>
                    <TableHead>Próximo vencimento</TableHead>
                    <TableHead className="w-[140px] text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {licencas.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                        Nenhuma licença cadastrada.
                      </TableCell>
                    </TableRow>
                  ) : (
                    licencas.map((l) => (
                      <TableRow key={l.id}>
                        <TableCell className="text-sm font-medium">{l.nome}</TableCell>
                        <TableCell>
                          <Badge variant="secondary">{ROTULO_FREQUENCIA[l.frequencia] ?? l.frequencia}</Badge>
                        </TableCell>
                        <TableCell className="text-sm">{formatarData(l.proximoVencimento)}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => abrirHistorico(l)}>
                              <History className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 p-0"
                              onClick={() => {
                                setLicencaParaEditar(l);
                                setDialogAberto(true);
                              }}
                            >
                              <Edit className="h-3.5 w-3.5" />
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-destructive" disabled={excluindo === l.id}>
                                  {excluindo === l.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Excluir esta licença?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    As tarefas já geradas continuam no quadro -- só a recorrência futura é desativada.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => aoExcluir(l.id)}>Confirmar exclusão</AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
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

      <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
        <DialogContent className="max-h-[85vh] max-w-md overflow-y-auto md:max-w-lg">
          <DialogHeader>
            <DialogTitle>{licencaParaEditar ? 'Editar licença' : 'Nova licença'}</DialogTitle>
          </DialogHeader>
          <FormLicenca
            empresaId={empresaId}
            licencaInicial={licencaParaEditar}
            onSaveComplete={() => {
              setDialogAberto(false);
              carregar();
            }}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={!!licencaParaHistorico} onOpenChange={(aberto) => !aberto && setLicencaParaHistorico(null)}>
        <DialogContent className="max-h-[85vh] max-w-md overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Histórico de gerações -- {licencaParaHistorico?.nome}</DialogTitle>
          </DialogHeader>
          {carregandoGeracoes ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : geracoes.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">Nenhum ciclo gerado ainda.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vencimento do ciclo</TableHead>
                  <TableHead>Gerado em</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {geracoes.map((g: any) => (
                  <TableRow key={g.id}>
                    <TableCell className="text-sm">{formatarData(g.vencimentoReferente)}</TableCell>
                    <TableCell className="text-sm">{new Date(g.geradoEm).toLocaleDateString('pt-BR')}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </DialogContent>
      </Dialog>
    </LayoutPrincipal>
  );
}
