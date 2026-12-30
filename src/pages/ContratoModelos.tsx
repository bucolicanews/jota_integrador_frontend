import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Edit, FileText, Loader2, Printer, PlusCircle, Trash2 } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import FormModeloContrato from '../components/contratos/FormModeloContrato';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import { listarModelosContrato, excluirModeloContrato } from '../servicos/contratos';
import { obterEmpresa } from '../servicos/empresas';
import { abrirJanelaVisualizarImprimir } from '../utils/janelaVisualizarImprimir';
import { showError, showSuccess } from '../utils/toast';

const formatarCnpj = (valor: string) => {
  const digitos = (valor ?? '').replace(/\D/g, '');
  return digitos.length === 14 ? digitos.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5') : valor ?? '';
};

export default function ContratoModelos() {
  const { empresaId } = useEmpresaAtiva();
  const [modelos, setModelos] = useState<any[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [dialogAberto, setDialogAberto] = useState(false);
  const [modeloParaEditar, setModeloParaEditar] = useState<any | null>(null);
  const [excluindo, setExcluindo] = useState<string | null>(null);

  function carregar() {
    if (!empresaId) return;
    setCarregando(true);
    listarModelosContrato(empresaId)
      .then(setModelos)
      .catch((e) => showError(e.message))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, [empresaId]);

  async function excluir(modelo: any) {
    if (!confirm(`Excluir o modelo "${modelo.titulo}"?`)) return;
    setExcluindo(modelo.id);
    try {
      await excluirModeloContrato(empresaId!, modelo.id);
      showSuccess('Modelo excluído.');
      carregar();
    } catch (e: any) {
      showError(e.message ?? 'Não foi possível excluir -- talvez já exista contrato gerado a partir deste modelo');
    } finally {
      setExcluindo(null);
    }
  }

  async function imprimirModelo(modelo: any) {
    const conteudo = modelo.tipoConteudo === 'html' ? modelo.conteudoTemplate : `<pre style="white-space:pre-wrap;font-family:inherit">${modelo.conteudoTemplate}</pre>`;

    let cabecalhoHtml: string | null = null;
    if (modelo.cabecalhoModo === 'texto_livre') {
      cabecalhoHtml = modelo.cabecalhoTextoLivre ?? null;
    } else {
      try {
        const empresa = await obterEmpresa(empresaId!);
        const base = `<strong>${empresa.razaoSocial}</strong><br/>CNPJ ${formatarCnpj(empresa.cnpj)}`;
        cabecalhoHtml = modelo.cabecalhoTitulo ? `${base}<br/>${modelo.cabecalhoTitulo}` : base;
      } catch {
        cabecalhoHtml = modelo.cabecalhoTitulo ?? null;
      }
    }

    const rodapeHtml =
      modelo.rodapeModo === 'texto_livre'
        ? modelo.rodapeTextoLivre ?? null
        : [modelo.rodapeEndereco, modelo.rodapeTelefone].filter(Boolean).join(' · ') || null;

    abrirJanelaVisualizarImprimir(conteudo, () => showError('Popup bloqueado! Permita popups para visualizar.'), {
      comBorda: true,
      marcaDaguaUrl: modelo.marcaDaguaUrl,
      cabecalhoHtml,
      rodapeHtml,
    });
  }

  if (!empresaId) return null;

  return (
    <LayoutPrincipal>
      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Link to="/contratos" className="mb-1 flex items-center text-sm text-muted-foreground hover:underline">
            <ArrowLeft className="mr-1 h-3.5 w-3.5" /> Voltar pra Contratos
          </Link>
          <h1 className="flex items-center text-2xl font-bold md:text-3xl">
            <FileText className="mr-2 h-6 w-6" /> Modelos de Contrato
          </h1>
        </div>
        <Button
          onClick={() => {
            setModeloParaEditar(null);
            setDialogAberto(true);
          }}
        >
          <PlusCircle className="mr-2 h-4 w-4" /> Novo modelo
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {carregando ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Título</TableHead>
                  <TableHead className="w-[100px]">Formato</TableHead>
                  <TableHead className="w-[140px] text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {modelos.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="h-24 text-center text-muted-foreground">
                      Nenhum modelo cadastrado.
                    </TableCell>
                  </TableRow>
                ) : (
                  modelos.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell className="font-medium">{m.titulo}</TableCell>
                      <TableCell className="text-sm uppercase text-muted-foreground">{m.tipoConteudo}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => imprimirModelo(m)} title="Visualizar e imprimir">
                            <Printer className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 w-8 p-0"
                            onClick={() => {
                              setModeloParaEditar(m);
                              setDialogAberto(true);
                            }}
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => excluir(m)} disabled={excluindo === m.id}>
                            {excluindo === m.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
        <DialogContent className="max-h-[95vh] max-w-md overflow-y-auto md:max-w-[95vw]">
          <DialogHeader>
            <DialogTitle>{modeloParaEditar ? 'Editar modelo' : 'Novo modelo de contrato'}</DialogTitle>
          </DialogHeader>
          <FormModeloContrato
            empresaId={empresaId}
            modeloInicial={modeloParaEditar}
            onSaveComplete={() => {
              setDialogAberto(false);
              carregar();
            }}
          />
        </DialogContent>
      </Dialog>
    </LayoutPrincipal>
  );
}
