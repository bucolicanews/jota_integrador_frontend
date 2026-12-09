import { useEffect, useState } from 'react';
import { Loader2, PlusCircle, Edit, Power, PowerOff } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import FormRubricaFolha from './FormRubricaFolha';
import { listarRubricas, desativarRubrica } from '../../servicos/folhaPagamento';
import { showError, showSuccess } from '../../utils/toast';

export default function SecaoRubricasFolha({ empresaId }) {
  const [rubricas, setRubricas] = useState([]);
  const [carregando, setCarregando] = useState(false);
  const [apenasAtivas, setApenasAtivas] = useState(true);
  const [dialogAberto, setDialogAberto] = useState(false);
  const [rubricaParaEditar, setRubricaParaEditar] = useState(null);
  const [processando, setProcessando] = useState(null);

  function carregar() {
    setCarregando(true);
    listarRubricas(empresaId, apenasAtivas)
      .then(setRubricas)
      .catch((erro) => showError(erro.message))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, [empresaId, apenasAtivas]);

  async function desativar(rubrica) {
    setProcessando(rubrica.id);
    try {
      await desativarRubrica(empresaId, rubrica.id);
      showSuccess('Rubrica desativada.');
      carregar();
    } catch (erro) {
      showError(erro.message);
    } finally {
      setProcessando(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <Button variant="outline" onClick={() => setApenasAtivas((v) => !v)} className="w-full sm:w-auto">
          {apenasAtivas ? 'Mostrando ativas' : 'Mostrando todas'}
        </Button>
        <Button
          onClick={() => {
            setRubricaParaEditar(null);
            setDialogAberto(true);
          }}
          className="w-full sm:w-auto"
        >
          <PlusCircle className="mr-2 h-4 w-4" /> Nova rubrica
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
                    <TableHead>Nome</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Lançamento</TableHead>
                    <TableHead className="w-[90px]">Status</TableHead>
                    <TableHead className="w-[80px] text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rubricas.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                        Nenhuma rubrica cadastrada.
                      </TableCell>
                    </TableRow>
                  ) : (
                    rubricas.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium">{r.nome}</TableCell>
                        <TableCell className="text-sm">{r.tipo === 'provento' ? 'Provento' : 'Desconto'}</TableCell>
                        <TableCell className="text-sm">{r.contaDespesaId ? 'Gera título' : 'Só nos totais'}</TableCell>
                        <TableCell>
                          <Badge variant={r.ativo ? 'success' : 'secondary'}>{r.ativo ? 'Ativa' : 'Inativa'}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 p-0"
                              onClick={() => {
                                setRubricaParaEditar(r);
                                setDialogAberto(true);
                              }}
                            >
                              <Edit className="h-3.5 w-3.5" />
                            </Button>
                            {r.ativo && (
                              <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => desativar(r)} disabled={processando === r.id}>
                                {processando === r.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PowerOff className="h-3.5 w-3.5" />}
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

      <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
        <DialogContent className="max-w-md md:max-w-[70%]">
          <DialogHeader>
            <DialogTitle>{rubricaParaEditar ? 'Editar rubrica' : 'Nova rubrica'}</DialogTitle>
          </DialogHeader>
          <FormRubricaFolha
            empresaId={empresaId}
            rubricaInicial={rubricaParaEditar}
            onSaveComplete={() => {
              setDialogAberto(false);
              carregar();
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
