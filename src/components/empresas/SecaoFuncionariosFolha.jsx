import { useEffect, useState } from 'react';
import { Loader2, PlusCircle, Edit, Power, PowerOff } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import FormFuncionario from './FormFuncionario';
import { listarFuncionarios, desativarFuncionario, reativarFuncionario } from '../../servicos/folhaPagamento';
import { showError, showSuccess } from '../../utils/toast';

export default function SecaoFuncionariosFolha({ empresaId }) {
  const [funcionarios, setFuncionarios] = useState([]);
  const [carregando, setCarregando] = useState(false);
  const [apenasAtivos, setApenasAtivos] = useState(true);
  const [dialogAberto, setDialogAberto] = useState(false);
  const [funcionarioParaEditar, setFuncionarioParaEditar] = useState(null);
  const [processando, setProcessando] = useState(null);

  function carregar() {
    setCarregando(true);
    listarFuncionarios(empresaId, apenasAtivos)
      .then(setFuncionarios)
      .catch((erro) => showError(erro.message))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, [empresaId, apenasAtivos]);

  async function alternarAtivo(funcionario) {
    setProcessando(funcionario.id);
    try {
      if (funcionario.ativo) {
        await desativarFuncionario(empresaId, funcionario.id);
        showSuccess('Funcionário desativado.');
      } else {
        await reativarFuncionario(empresaId, funcionario.id);
        showSuccess('Funcionário reativado.');
      }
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
        <div className="flex w-full gap-2 sm:w-auto">
          <Button variant="outline" onClick={() => setApenasAtivos((v) => !v)} className="w-full sm:w-auto">
            {apenasAtivos ? 'Mostrando ativos' : 'Mostrando todos'}
          </Button>
        </div>
        <Button
          onClick={() => {
            setFuncionarioParaEditar(null);
            setDialogAberto(true);
          }}
          className="w-full sm:w-auto"
        >
          <PlusCircle className="mr-2 h-4 w-4" /> Novo funcionário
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
                    <TableHead>CPF</TableHead>
                    <TableHead>Cargo</TableHead>
                    <TableHead>Salário base</TableHead>
                    <TableHead className="w-[90px]">Status</TableHead>
                    <TableHead className="w-[100px] text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {funcionarios.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                        Nenhum funcionário cadastrado.
                      </TableCell>
                    </TableRow>
                  ) : (
                    funcionarios.map((f) => (
                      <TableRow key={f.id}>
                        <TableCell className="font-medium">{f.nome}</TableCell>
                        <TableCell className="text-sm">{f.cpf}</TableCell>
                        <TableCell className="text-sm">{f.cargo || '—'}</TableCell>
                        <TableCell className="text-sm">{f.salarioBase.toFixed(2)}</TableCell>
                        <TableCell>
                          <Badge variant={f.ativo ? 'success' : 'secondary'}>{f.ativo ? 'Ativo' : 'Inativo'}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 p-0"
                              onClick={() => {
                                setFuncionarioParaEditar(f);
                                setDialogAberto(true);
                              }}
                            >
                              <Edit className="h-3.5 w-3.5" />
                            </Button>
                            <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => alternarAtivo(f)} disabled={processando === f.id}>
                              {processando === f.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : f.ativo ? <PowerOff className="h-3.5 w-3.5" /> : <Power className="h-3.5 w-3.5" />}
                            </Button>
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
        <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto md:max-w-[85%]">
          <DialogHeader>
            <DialogTitle>{funcionarioParaEditar ? 'Editar funcionário' : 'Novo funcionário'}</DialogTitle>
          </DialogHeader>
          <FormFuncionario
            empresaId={empresaId}
            funcionarioInicial={funcionarioParaEditar}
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
