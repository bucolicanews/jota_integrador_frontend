import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { ArrowDown, ArrowUp, Loader2, PlusCircle, Search, Settings, Trash2 } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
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
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import { atualizarColuna, criarColuna, excluirColuna, listarQuadros, reordenarColunas } from '../servicos/tarefas';
import { showError, showSuccess } from '../utils/toast';

const normalizarBusca = (texto: string) => texto.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase();

export default function ColunasTarefas() {
  const { usuario } = useSelector((state: any) => state.autenticacao);
  const { empresaId } = useEmpresaAtiva();
  const ehDono = Boolean(usuario?.nuncaRestringe);

  const [quadros, setQuadros] = useState<any[]>([]);
  const [quadroSelecionadoId, setQuadroSelecionadoId] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [busca, setBusca] = useState('');
  const [colunas, setColunas] = useState<any[]>([]);
  const [novoNome, setNovoNome] = useState('');
  const [salvandoNova, setSalvandoNova] = useState(false);

  function carregar() {
    if (!empresaId) return;
    setCarregando(true);
    listarQuadros(empresaId)
      .then((resp: any[]) => {
        setQuadros(resp);
        setQuadroSelecionadoId((atual) => (atual && resp.some((q) => q.id === atual) ? atual : resp[0]?.id ?? null));
      })
      .catch((e: any) => showError(e.message ?? 'Não foi possível carregar os quadros'))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, [empresaId]);

  const quadroAtual = quadros.find((q) => q.id === quadroSelecionadoId) ?? null;
  useEffect(() => setColunas(quadroAtual?.colunas ?? []), [quadroAtual]);

  async function adicionar() {
    if (!quadroAtual || !novoNome.trim()) return;
    setSalvandoNova(true);
    try {
      await criarColuna(empresaId, quadroAtual.id, novoNome.trim(), false);
      setNovoNome('');
      carregar();
    } catch (e: any) {
      showError(e.message ?? 'Não foi possível criar a coluna');
    } finally {
      setSalvandoNova(false);
    }
  }

  async function renomear(coluna: any, nome: string) {
    try {
      await atualizarColuna(empresaId, quadroAtual.id, coluna.id, { nome });
      carregar();
    } catch (e: any) {
      showError(e.message ?? 'Não foi possível renomear a coluna');
    }
  }

  async function alternarFinal(coluna: any) {
    try {
      await atualizarColuna(empresaId, quadroAtual.id, coluna.id, { ehFinal: !coluna.ehFinal });
      carregar();
    } catch (e: any) {
      showError(e.message ?? 'Não foi possível alterar a coluna');
    }
  }

  async function mover(indice: number, direcao: number) {
    const alvo = indice + direcao;
    if (alvo < 0 || alvo >= colunas.length) return;
    const novaOrdem = [...colunas];
    [novaOrdem[indice], novaOrdem[alvo]] = [novaOrdem[alvo], novaOrdem[indice]];
    setColunas(novaOrdem);
    try {
      await reordenarColunas(empresaId, quadroAtual.id, novaOrdem.map((c) => c.id));
      carregar();
    } catch (e: any) {
      showError(e.message ?? 'Não foi possível reordenar');
      setColunas(quadroAtual.colunas);
    }
  }

  async function excluir(coluna: any) {
    try {
      await excluirColuna(empresaId, quadroAtual.id, coluna.id);
      showSuccess('Coluna excluída.');
      carregar();
    } catch (e: any) {
      showError(e.message ?? 'Não foi possível excluir a coluna');
    }
  }

  if (!empresaId) {
    return (
      <LayoutPrincipal>
        <p className="text-sm text-muted-foreground">Selecione uma empresa.</p>
      </LayoutPrincipal>
    );
  }

  const colunasFiltradas = colunas
    .map((coluna, indice) => ({ coluna, indice }))
    .filter(({ coluna }) => normalizarBusca(coluna.nome).includes(normalizarBusca(busca)));

  return (
    <LayoutPrincipal>
      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="flex items-center text-2xl font-bold md:text-3xl">
          <Settings className="mr-2 h-6 w-6" /> Colunas de quadro
        </h1>
      </div>

      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <Select value={quadroSelecionadoId ?? ''} onValueChange={setQuadroSelecionadoId}>
          <SelectTrigger className="sm:w-56">
            <SelectValue placeholder="Quadro" />
          </SelectTrigger>
          <SelectContent>
            {quadros.map((quadro) => (
              <SelectItem key={quadro.id} value={quadro.id}>
                {quadro.nome}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar coluna..." className="pl-8" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
      </div>

      {carregando || !quadroAtual ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : (
        <div className="space-y-2">
          {colunasFiltradas.length === 0 && (
            <Card>
              <CardContent className="flex h-24 items-center justify-center text-sm text-muted-foreground">
                {colunas.length === 0 ? 'Nenhuma coluna cadastrada ainda.' : 'Nenhuma coluna encontrada pra essa busca.'}
              </CardContent>
            </Card>
          )}
          {colunasFiltradas.map(({ coluna, indice }) => (
            <Card key={coluna.id}>
              <CardContent className="flex items-center gap-2 p-3">
                {ehDono && (
                  <div className="flex flex-col">
                    <Button size="sm" variant="ghost" className="h-5 w-5 p-0" disabled={indice === 0} onClick={() => mover(indice, -1)}>
                      <ArrowUp className="h-3 w-3" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-5 w-5 p-0"
                      disabled={indice === colunas.length - 1}
                      onClick={() => mover(indice, 1)}
                    >
                      <ArrowDown className="h-3 w-3" />
                    </Button>
                  </div>
                )}
                {ehDono ? (
                  <Input
                    key={coluna.id}
                    defaultValue={coluna.nome}
                    className="h-8 flex-1"
                    onBlur={(e) => {
                      const valor = e.target.value.trim();
                      if (valor && valor !== coluna.nome) renomear(coluna, valor);
                    }}
                  />
                ) : (
                  <span className="flex-1 text-sm font-medium">{coluna.nome}</span>
                )}
                {ehDono ? (
                  <label className="flex items-center gap-1 whitespace-nowrap text-xs text-muted-foreground">
                    <Checkbox checked={coluna.ehFinal} onCheckedChange={() => alternarFinal(coluna)} /> Final
                  </label>
                ) : (
                  coluna.ehFinal && (
                    <Badge variant="success" className="text-[10px]">
                      Final
                    </Badge>
                  )
                )}
                {ehDono && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive">
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Excluir coluna "{coluna.nome}"?</AlertDialogTitle>
                        <AlertDialogDescription>Só funciona se não tiver tarefa dentro. Essa ação não pode ser desfeita.</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={() => excluir(coluna)}>Confirmar exclusão</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {ehDono && quadroAtual && (
        <div className="mt-3 flex gap-2">
          <Input placeholder="Nova coluna" value={novoNome} onChange={(e) => setNovoNome(e.target.value)} />
          <Button onClick={adicionar} disabled={salvandoNova}>
            {salvandoNova ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PlusCircle className="mr-2 h-4 w-4" />}
            Adicionar
          </Button>
        </div>
      )}
    </LayoutPrincipal>
  );
}
