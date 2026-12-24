import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Layers, Loader2, PlusCircle, Search, Trash2 } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import { atualizarQuadro, criarColuna, criarQuadro, excluirQuadro, listarModelosQuadroTarefas, listarQuadros } from '../servicos/tarefas';
import { showError, showSuccess } from '../utils/toast';

const normalizarBusca = (texto: string) => texto.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase();

/** Dialog de criação -- minimalista de propósito (nome + select modelo), nunca reconstrói o editor de colunas aqui (isso é a tela /colunas-tarefas). */
function DialogNovoQuadro({ empresaId, modelos, aberto, onFechar, onCriado }: {
  empresaId: string;
  modelos: any[];
  aberto: boolean;
  onFechar: () => void;
  onCriado: () => void;
}) {
  const [nome, setNome] = useState('');
  const [modeloId, setModeloId] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) {
      setNome('');
      setModeloId('');
    }
  }, [aberto]);

  async function criar() {
    const nomeModelo = modelos.find((m) => m.id === modeloId)?.nome;
    const nomeFinal = nome.trim() || nomeModelo;
    if (!nomeFinal) {
      showError('Informe um nome pro quadro ou escolha um modelo');
      return;
    }
    setSalvando(true);
    try {
      await criarQuadro(empresaId, nomeFinal, modeloId || undefined);
      showSuccess('Quadro criado.');
      onCriado();
    } catch (e: any) {
      showError(e.message ?? 'Não foi possível criar o quadro');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Novo quadro</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Nome</Label>
            <Input placeholder="Nome do quadro" value={nome} onChange={(e) => setNome(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Modelo (opcional)</Label>
            <Select value={modeloId || '__nenhum__'} onValueChange={(v) => setModeloId(v === '__nenhum__' ? '' : v)}>
              <SelectTrigger>
                <SelectValue placeholder="Usar modelo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__nenhum__">Sem modelo (colunas padrão)</SelectItem>
                {modelos.map((modelo) => (
                  <SelectItem key={modelo.id} value={modelo.id}>
                    {modelo.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button className="w-full" disabled={salvando} onClick={criar}>
            {salvando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Criar quadro
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Edição de UM quadro por vez -- renomear, aplicar modelo (soma as colunas do modelo
 * escolhido às colunas já existentes -- nunca substitui/apaga, pedido 2026-12-24: trocar
 * de modelo destrutivamente quebraria tarefa já vinculada a uma colunaId existente) e
 * excluir, aberto a partir do card clicado.
 */
function DialogEditarQuadro({ empresaId, quadro, modelos, aberto, onFechar, onAtualizado }: {
  empresaId: string;
  quadro: any | null;
  modelos: any[];
  aberto: boolean;
  onFechar: () => void;
  onAtualizado: () => void;
}) {
  const [nome, setNome] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [modeloId, setModeloId] = useState('');
  const [aplicandoModelo, setAplicandoModelo] = useState(false);

  useEffect(() => {
    if (quadro) setNome(quadro.nome);
    setModeloId('');
  }, [quadro]);

  async function salvar() {
    if (!quadro || !nome.trim() || nome.trim() === quadro.nome) return;
    setSalvando(true);
    try {
      await atualizarQuadro(empresaId, quadro.id, nome.trim());
      showSuccess('Quadro renomeado.');
      onAtualizado();
    } catch (e: any) {
      showError(e.message ?? 'Não foi possível renomear o quadro');
    } finally {
      setSalvando(false);
    }
  }

  async function aplicarModelo() {
    if (!quadro || !modeloId) return;
    const modelo = modelos.find((m) => m.id === modeloId);
    if (!modelo) return;
    setAplicandoModelo(true);
    try {
      for (const coluna of modelo.colunas) {
        await criarColuna(empresaId, quadro.id, coluna.nome, coluna.ehFinal);
      }
      showSuccess(`${modelo.colunas.length} coluna(s) do modelo "${modelo.nome}" adicionada(s).`);
      setModeloId('');
      onAtualizado();
    } catch (e: any) {
      showError(e.message ?? 'Não foi possível aplicar o modelo');
    } finally {
      setAplicandoModelo(false);
    }
  }

  async function excluir() {
    if (!quadro) return;
    setExcluindo(true);
    try {
      await excluirQuadro(empresaId, quadro.id);
      showSuccess('Quadro excluído.');
      onAtualizado();
      onFechar();
    } catch (e: any) {
      showError(e.message ?? 'Não foi possível excluir o quadro');
    } finally {
      setExcluindo(false);
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Editar quadro</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Nome</Label>
            <Input value={nome} onChange={(e) => setNome(e.target.value)} />
          </div>
          <Button className="w-full" disabled={salvando || !nome.trim() || nome.trim() === quadro?.nome} onClick={salvar}>
            {salvando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Salvar alterações
          </Button>

          <div className="space-y-1.5 rounded-md border p-2">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Aplicar modelo</Label>
            <p className="text-xs text-muted-foreground">Adiciona as colunas do modelo escolhido às colunas já existentes -- não substitui nem apaga nenhuma.</p>
            <Select value={modeloId || '__nenhum__'} onValueChange={(v) => setModeloId(v === '__nenhum__' ? '' : v)}>
              <SelectTrigger>
                <SelectValue placeholder="Escolher modelo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__nenhum__">Escolher modelo</SelectItem>
                {modelos.map((modelo) => (
                  <SelectItem key={modelo.id} value={modelo.id}>
                    {modelo.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" className="w-full" disabled={aplicandoModelo || !modeloId} onClick={aplicarModelo}>
              {aplicandoModelo && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Aplicar modelo
            </Button>
          </div>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" className="w-full text-destructive" disabled={excluindo}>
                {excluindo ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />} Excluir quadro
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Excluir quadro "{quadro?.nome}"?</AlertDialogTitle>
                <AlertDialogDescription>Só funciona se não tiver tarefa dentro. Essa ação não pode ser desfeita.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={excluir}>Confirmar exclusão</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function QuadrosTarefas() {
  const { usuario } = useSelector((state: any) => state.autenticacao);
  const { empresaId } = useEmpresaAtiva();
  const ehDono = Boolean(usuario?.nuncaRestringe);

  const [quadros, setQuadros] = useState<any[]>([]);
  const [modelos, setModelos] = useState<any[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [busca, setBusca] = useState('');
  const [dialogNovoAberto, setDialogNovoAberto] = useState(false);
  const [quadroParaEditar, setQuadroParaEditar] = useState<any | null>(null);

  function carregar() {
    if (!empresaId) return;
    setCarregando(true);
    listarQuadros(empresaId)
      .then(setQuadros)
      .catch((e: any) => showError(e.message ?? 'Não foi possível carregar os quadros'))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, [empresaId]);

  useEffect(() => {
    listarModelosQuadroTarefas()
      .then(setModelos)
      .catch(() => {});
  }, []);

  if (!empresaId) {
    return (
      <LayoutPrincipal>
        <p className="text-sm text-muted-foreground">Selecione uma empresa.</p>
      </LayoutPrincipal>
    );
  }

  const quadrosFiltrados = quadros.filter((q) => normalizarBusca(q.nome).includes(normalizarBusca(busca)));

  return (
    <LayoutPrincipal>
      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="flex items-center text-2xl font-bold md:text-3xl">
          <Layers className="mr-2 h-6 w-6" /> Quadros de tarefas
        </h1>
        {ehDono && (
          <Button onClick={() => setDialogNovoAberto(true)} className="w-full sm:w-auto">
            <PlusCircle className="mr-2 h-4 w-4" /> Novo quadro
          </Button>
        )}
      </div>

      <div className="relative mb-4 max-w-sm">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar quadro..." className="pl-8" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>

      {carregando ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : quadrosFiltrados.length === 0 ? (
        <Card>
          <CardContent className="flex h-24 items-center justify-center text-sm text-muted-foreground">
            {quadros.length === 0 ? 'Nenhum quadro cadastrado ainda.' : 'Nenhum quadro encontrado pra essa busca.'}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {quadrosFiltrados.map((quadro) => (
            <Card
              key={quadro.id}
              className={ehDono ? 'cursor-pointer transition-colors hover:border-primary/50 hover:bg-muted/30' : ''}
              onClick={ehDono ? () => setQuadroParaEditar(quadro) : undefined}
            >
              <CardContent className="space-y-2 p-4">
                <p className="font-medium">{quadro.nome}</p>
                <Badge variant="secondary">{quadro.colunas.length} colunas</Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <DialogNovoQuadro
        empresaId={empresaId}
        modelos={modelos}
        aberto={dialogNovoAberto}
        onFechar={() => setDialogNovoAberto(false)}
        onCriado={() => {
          setDialogNovoAberto(false);
          carregar();
        }}
      />

      <DialogEditarQuadro
        empresaId={empresaId}
        quadro={quadroParaEditar}
        modelos={modelos}
        aberto={!!quadroParaEditar}
        onFechar={() => setQuadroParaEditar(null)}
        onAtualizado={carregar}
      />
    </LayoutPrincipal>
  );
}
