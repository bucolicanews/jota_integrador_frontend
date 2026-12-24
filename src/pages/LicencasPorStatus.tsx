import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Edit, LayoutGrid, List, Loader2, ShieldCheck, Trash2 } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
import { excluirLicenca, listarLicencasComStatus } from '../servicos/licencas';
import { showError, showSuccess } from '../utils/toast';

// Segmento da URL (kebab) <-> chave de status do backend (camelCase).
const CHAVE_POR_SEGMENTO: Record<string, string> = {
  ativas: 'ativa',
  atrasadas: 'atrasada',
  'em-andamento': 'emAndamento',
  concluidas: 'concluida',
};

const ROTULO_POR_SEGMENTO: Record<string, { titulo: string; variante: any }> = {
  ativas: { titulo: 'Licenças Ativas', variante: 'secondary' },
  atrasadas: { titulo: 'Licenças Atrasadas', variante: 'destructive' },
  'em-andamento': { titulo: 'Licenças Em Andamento', variante: 'warning' },
  concluidas: { titulo: 'Licenças Concluídas', variante: 'success' },
};

const ROTULO_FREQUENCIA: Record<string, string> = {
  mensal: 'Mensal',
  bimestral: 'Bimestral',
  trimestral: 'Trimestral',
  semestral: 'Semestral',
  anual: 'Anual',
  personalizada: 'Personalizada',
};

const formatarData = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR');

export default function LicencasPorStatus() {
  const { status } = useParams<{ status: string }>();
  const { empresaId } = useEmpresaAtiva();
  const [licencas, setLicencas] = useState<any[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [visualizacao, setVisualizacao] = useState<'lista' | 'card'>('lista');
  const [licencaParaEditar, setLicencaParaEditar] = useState<any | null>(null);
  const [excluindo, setExcluindo] = useState<string | null>(null);

  const segmento = status && ROTULO_POR_SEGMENTO[status] ? status : 'ativas';
  const chaveStatus = CHAVE_POR_SEGMENTO[segmento];
  const rotulo = ROTULO_POR_SEGMENTO[segmento];

  function carregar() {
    if (!empresaId) return;
    setCarregando(true);
    listarLicencasComStatus(empresaId)
      .then(setLicencas)
      .catch((erro: any) => showError(erro.message))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, [empresaId]);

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

  if (!empresaId) return null;

  const filtradas = licencas.filter((l) => l.status === chaveStatus);

  return (
    <LayoutPrincipal>
      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="flex items-center text-2xl font-bold md:text-3xl">
          <ShieldCheck className="mr-2 h-6 w-6" /> {rotulo.titulo}
          <Badge variant={rotulo.variante} className="ml-3">
            {filtradas.length}
          </Badge>
        </h1>
        <div className="flex gap-1 rounded-md border p-1">
          <Button size="sm" variant={visualizacao === 'lista' ? 'default' : 'ghost'} onClick={() => setVisualizacao('lista')}>
            <List className="mr-1.5 h-4 w-4" /> Lista
          </Button>
          <Button size="sm" variant={visualizacao === 'card' ? 'default' : 'ghost'} onClick={() => setVisualizacao('card')}>
            <LayoutGrid className="mr-1.5 h-4 w-4" /> Card
          </Button>
        </div>
      </div>

      {carregando ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : filtradas.length === 0 ? (
        <Card>
          <CardContent className="flex h-24 items-center justify-center text-sm text-muted-foreground">
            Nenhuma licença nesse status.
          </CardContent>
        </Card>
      ) : visualizacao === 'lista' ? (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Frequência</TableHead>
                    <TableHead>Próximo vencimento</TableHead>
                    <TableHead className="w-[100px] text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtradas.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="text-sm font-medium">{l.nome}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{ROTULO_FREQUENCIA[l.frequencia] ?? l.frequencia}</Badge>
                      </TableCell>
                      <TableCell className="text-sm">{formatarData(l.proximoVencimento)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => setLicencaParaEditar(l)}>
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
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtradas.map((l) => (
            <Card key={l.id} className="cursor-pointer transition-colors hover:border-primary/50 hover:bg-muted/30" onClick={() => setLicencaParaEditar(l)}>
              <CardContent className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium">{l.nome}</p>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 w-7 shrink-0 p-0 text-destructive"
                        disabled={excluindo === l.id}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {excluindo === l.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent onClick={(e) => e.stopPropagation()}>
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
                <div className="flex items-center justify-between">
                  <Badge variant="secondary">{ROTULO_FREQUENCIA[l.frequencia] ?? l.frequencia}</Badge>
                  <span className="text-xs text-muted-foreground">{formatarData(l.proximoVencimento)}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!licencaParaEditar} onOpenChange={(aberto) => !aberto && setLicencaParaEditar(null)}>
        <DialogContent className="max-h-[85vh] max-w-md overflow-y-auto md:max-w-lg">
          <DialogHeader>
            <DialogTitle>Editar licença</DialogTitle>
          </DialogHeader>
          <FormLicenca
            empresaId={empresaId}
            licencaInicial={licencaParaEditar}
            onSaveComplete={() => {
              setLicencaParaEditar(null);
              carregar();
            }}
          />
        </DialogContent>
      </Dialog>
    </LayoutPrincipal>
  );
}
