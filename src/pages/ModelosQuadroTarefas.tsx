import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { ArrowDown, ArrowUp, ClipboardList, Loader2, PlusCircle, Search, Trash2 } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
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
import {
  atualizarModeloQuadroTarefas,
  criarModeloQuadroTarefas,
  excluirModeloQuadroTarefas,
  listarModelosQuadroTarefas,
} from '../servicos/tarefas';
import { showError, showSuccess } from '../utils/toast';

// Sem acento, sem caixa -- mesmo princípio de MenuLateral/busca de produtos do DeliveryHub.
const normalizarBusca = (texto: string) => texto.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase();

interface ColunaRascunho {
  nome: string;
  ehFinal: boolean;
}

/** Editor de UM modelo por vez (dentro do Dialog) -- nunca a lista inteira expandida junto, era isso que deixava a tela anterior ilegível. Edição sempre substitui nome+colunas inteiros (replace-all no backend), não há PATCH de 1 coluna aqui. */
function EditorModeloQuadro({ modelo, onSalvo }: { modelo: any | null; onSalvo: () => void }) {
  const [nome, setNome] = useState(modelo?.nome ?? '');
  const [colunas, setColunas] = useState<ColunaRascunho[]>(
    modelo ? modelo.colunas.map((c: any) => ({ nome: c.nome, ehFinal: c.ehFinal })) : [],
  );
  const [novaColuna, setNovaColuna] = useState('');
  const [salvando, setSalvando] = useState(false);

  function adicionarColuna() {
    if (!novaColuna.trim()) return;
    setColunas((atual) => [...atual, { nome: novaColuna.trim(), ehFinal: false }]);
    setNovaColuna('');
  }

  function removerColuna(indice: number) {
    setColunas((atual) => atual.filter((_, i) => i !== indice));
  }

  function moverColuna(indice: number, direcao: number) {
    const alvo = indice + direcao;
    if (alvo < 0 || alvo >= colunas.length) return;
    setColunas((atual) => {
      const nova = [...atual];
      [nova[indice], nova[alvo]] = [nova[alvo], nova[indice]];
      return nova;
    });
  }

  function renomearColuna(indice: number, nomeColuna: string) {
    setColunas((atual) => atual.map((c, i) => (i === indice ? { ...c, nome: nomeColuna } : c)));
  }

  function alternarFinalColuna(indice: number) {
    setColunas((atual) => atual.map((c, i) => (i === indice ? { ...c, ehFinal: !c.ehFinal } : c)));
  }

  async function salvar() {
    if (!nome.trim() || colunas.length === 0) return;
    setSalvando(true);
    try {
      if (modelo) {
        await atualizarModeloQuadroTarefas(modelo.id, nome.trim(), colunas);
        showSuccess('Modelo atualizado.');
      } else {
        await criarModeloQuadroTarefas(nome.trim(), colunas);
        showSuccess('Modelo criado.');
      }
      onSalvo();
    } catch (e: any) {
      showError(e.message ?? 'Não foi possível salvar o modelo');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="max-h-[70vh] space-y-3 overflow-y-auto pr-1">
      <div className="space-y-1.5">
        <Input placeholder="Nome do modelo" value={nome} onChange={(e) => setNome(e.target.value)} />
      </div>
      <div className="space-y-1">
        {colunas.map((coluna, indice) => (
          <div key={indice} className="flex items-center gap-2 rounded border p-1.5">
            <div className="flex flex-col">
              <Button size="sm" variant="ghost" className="h-5 w-5 p-0" disabled={indice === 0} onClick={() => moverColuna(indice, -1)}>
                <ArrowUp className="h-3 w-3" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-5 w-5 p-0"
                disabled={indice === colunas.length - 1}
                onClick={() => moverColuna(indice, 1)}
              >
                <ArrowDown className="h-3 w-3" />
              </Button>
            </div>
            <Input className="h-8 flex-1" value={coluna.nome} onChange={(e) => renomearColuna(indice, e.target.value)} />
            <label className="flex items-center gap-1 whitespace-nowrap text-xs text-muted-foreground">
              <Checkbox checked={coluna.ehFinal} onCheckedChange={() => alternarFinalColuna(indice)} /> Final
            </label>
            <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive" onClick={() => removerColuna(indice)}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ))}
        {colunas.length === 0 && <p className="text-xs text-muted-foreground">Nenhuma etapa ainda -- adicione pelo menos 1.</p>}
      </div>
      <div className="flex gap-2">
        <Input placeholder="Nova etapa" value={novaColuna} onChange={(e) => setNovaColuna(e.target.value)} />
        <Button type="button" variant="outline" onClick={adicionarColuna}>
          Adicionar etapa
        </Button>
      </div>
      <Button className="w-full" disabled={salvando || !nome.trim() || colunas.length === 0} onClick={salvar}>
        {salvando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {modelo ? 'Salvar alterações' : 'Criar modelo'}
      </Button>
    </div>
  );
}

export default function ModelosQuadroTarefas() {
  const { usuario } = useSelector((state: any) => state.autenticacao);
  const ehSuperAdmin = usuario?.papel === 'SUPER_ADMIN';

  const [modelos, setModelos] = useState<any[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [busca, setBusca] = useState('');
  const [dialogAberto, setDialogAberto] = useState(false);
  const [modeloParaEditar, setModeloParaEditar] = useState<any | null>(null);
  const [excluindo, setExcluindo] = useState<string | null>(null);

  function carregar() {
    setCarregando(true);
    listarModelosQuadroTarefas()
      .then(setModelos)
      .catch((e: any) => showError(e.message ?? 'Não foi possível carregar os modelos'))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, []);

  async function aoExcluir(modelo: any) {
    setExcluindo(modelo.id);
    try {
      await excluirModeloQuadroTarefas(modelo.id);
      showSuccess('Modelo excluído.');
      carregar();
    } catch (e: any) {
      showError(e.message ?? 'Não foi possível excluir o modelo');
    } finally {
      setExcluindo(null);
    }
  }

  const modelosFiltrados = modelos.filter((m) => normalizarBusca(m.nome).includes(normalizarBusca(busca)));

  return (
    <LayoutPrincipal>
      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="flex items-center text-2xl font-bold md:text-3xl">
          <ClipboardList className="mr-2 h-6 w-6" /> Modelos de quadro
        </h1>
        {ehSuperAdmin && (
          <Button
            onClick={() => {
              setModeloParaEditar(null);
              setDialogAberto(true);
            }}
            className="w-full sm:w-auto"
          >
            <PlusCircle className="mr-2 h-4 w-4" /> Novo modelo
          </Button>
        )}
      </div>

      <p className="mb-4 text-sm text-muted-foreground">
        Catálogo global de fluxos prontos -- qualquer dono de quadro pode usar um destes como ponto de partida ao criar um quadro novo em Tarefas.
      </p>

      <div className="relative mb-4 max-w-sm">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar modelo..." className="pl-8" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>

      {carregando ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : modelosFiltrados.length === 0 ? (
        <Card>
          <CardContent className="flex h-24 items-center justify-center text-sm text-muted-foreground">
            {modelos.length === 0 ? 'Nenhum modelo cadastrado ainda.' : 'Nenhum modelo encontrado pra essa busca.'}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {modelosFiltrados.map((modelo) => (
            <Card
              key={modelo.id}
              className={ehSuperAdmin ? 'cursor-pointer transition-colors hover:border-primary/50 hover:bg-muted/30' : ''}
              onClick={
                ehSuperAdmin
                  ? () => {
                      setModeloParaEditar(modelo);
                      setDialogAberto(true);
                    }
                  : undefined
              }
            >
              <CardContent className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium">{modelo.nome}</p>
                  {ehSuperAdmin && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 shrink-0 p-0 text-destructive"
                          disabled={excluindo === modelo.id}
                          onClick={(e) => e.stopPropagation()}
                        >
                          {excluindo === modelo.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent onClick={(e) => e.stopPropagation()}>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Excluir modelo "{modelo.nome}"?</AlertDialogTitle>
                          <AlertDialogDescription>Essa ação não pode ser desfeita.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancelar</AlertDialogCancel>
                          <AlertDialogAction onClick={() => aoExcluir(modelo)}>Confirmar exclusão</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                </div>
                <Badge variant="secondary">{modelo.colunas.length} etapas</Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
        <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto md:max-w-[70%]">
          <DialogHeader>
            <DialogTitle>{modeloParaEditar ? `Editar -- ${modeloParaEditar.nome}` : 'Novo modelo'}</DialogTitle>
          </DialogHeader>
          <EditorModeloQuadro
            modelo={modeloParaEditar}
            onSalvo={() => {
              setDialogAberto(false);
              carregar();
            }}
          />
        </DialogContent>
      </Dialog>
    </LayoutPrincipal>
  );
}
