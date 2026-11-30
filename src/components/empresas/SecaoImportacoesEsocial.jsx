import { useEffect, useMemo, useState } from 'react';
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
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2 } from 'lucide-react';
import { efetuarLancamentoImportacaoEsocial, excluirImportacaoEsocial, listarImportacoesEsocial } from '../../servicos/esocial';
import { showError, showSuccess } from '../../utils/toast';

const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

function formatarMoeda(valor) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor ?? 0);
}

function formatarCompetencia(competencia) {
  const [ano, mes] = competencia.split('-').map(Number);
  return `${MESES[mes - 1]}/${ano}`;
}

/** Não existe histórico por arquivo (XML/CPF são persistidos só como resumo, nunca o XML
 * bruto -- ver importacoes_esocial_arquivos) -- esta lista lê o cabeçalho real de cada
 * importação confirmada (1 por competência, trava de reimportação no banco). */
export default function SecaoImportacoesEsocial({ empresaId }) {
  const hoje = new Date();
  const [ano, setAno] = useState(String(hoje.getFullYear()));
  const [mes, setMes] = useState('todos');
  const [importacoes, setImportacoes] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [processandoId, setProcessandoId] = useState(null);

  const anosDisponiveis = useMemo(() => Array.from({ length: 6 }, (_, i) => hoje.getFullYear() - i), [hoje]);

  function carregar() {
    setCarregando(true);
    return listarImportacoesEsocial(empresaId, { ano: Number(ano), mes: mes === 'todos' ? undefined : Number(mes) })
      .then(setImportacoes)
      .catch((erro) => showError(erro.message))
      .finally(() => setCarregando(false));
  }

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresaId, ano, mes]);

  async function efetuarLancamento(importacaoId) {
    setProcessandoId(importacaoId);
    try {
      await efetuarLancamentoImportacaoEsocial(empresaId, importacaoId);
      showSuccess('Lançamento gerado.');
      await carregar();
    } catch (erro) {
      showError(erro.message);
    } finally {
      setProcessandoId(null);
    }
  }

  async function excluir(importacaoId) {
    setProcessandoId(importacaoId);
    try {
      await excluirImportacaoEsocial(empresaId, importacaoId);
      showSuccess('Importação excluída -- a competência já pode ser reimportada.');
      await carregar();
    } catch (erro) {
      showError(erro.message);
    } finally {
      setProcessandoId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-3">
        <div>
          <Label className="mb-1 block text-xs">Ano</Label>
          <Select value={ano} onValueChange={setAno}>
            <SelectTrigger className="h-9 w-[110px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              {anosDisponiveis.map((a) => (
                <SelectItem key={a} value={String(a)}>{a}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="mb-1 block text-xs">Mês</Label>
          <Select value={mes} onValueChange={setMes}>
            <SelectTrigger className="h-9 w-[160px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os meses</SelectItem>
              {MESES.map((nome, indice) => (
                <SelectItem key={nome} value={String(indice + 1)}>{nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {carregando && <p className="text-sm text-muted-foreground">Carregando...</p>}

      {!carregando && importacoes.length === 0 && (
        <p className="text-sm text-muted-foreground">Nenhuma importação de folha nesse período.</p>
      )}

      {!carregando && importacoes.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Competência</TableHead>
              <TableHead>Importado em</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Salários</TableHead>
              <TableHead className="text-right">Pró-labore</TableHead>
              <TableHead className="text-right">INSS</TableHead>
              <TableHead className="text-right">FGTS</TableHead>
              <TableHead className="text-right">Arquivos</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {importacoes.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-medium">{formatarCompetencia(item.competencia)}</TableCell>
                <TableCell>{new Date(item.criadoEm).toLocaleDateString('pt-BR')}</TableCell>
                <TableCell>
                  {item.status === 'com_lancamento' ? (
                    <Badge variant="secondary">Com lançamento</Badge>
                  ) : (
                    <Badge variant="destructive">Sem lançamento</Badge>
                  )}
                </TableCell>
                <TableCell className="text-right">{formatarMoeda(item.brutoSalarios)}</TableCell>
                <TableCell className="text-right">{formatarMoeda(item.brutoProLabore)}</TableCell>
                <TableCell className="text-right">{formatarMoeda(item.totalInss)}</TableCell>
                <TableCell className="text-right">{item.totalFgts > 0 ? formatarMoeda(item.totalFgts) : '--'}</TableCell>
                <TableCell className="text-right">{item.quantidadeArquivos}</TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    {item.status === 'sem_lancamento' && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={processandoId === item.id}
                        onClick={() => efetuarLancamento(item.id)}
                      >
                        {processandoId === item.id && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
                        Efetuar lançamento
                      </Button>
                    )}
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button type="button" size="sm" variant="destructive" disabled={processandoId === item.id}>
                          Excluir
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Excluir importação de {formatarCompetencia(item.competencia)}?</AlertDialogTitle>
                          <AlertDialogDescription>
                            {item.status === 'com_lancamento'
                              ? 'O lançamento contábil gerado (débito/crédito da folha) será estornado. A competência fica livre pra reimportar.'
                              : 'Esta importação não tem lançamento ainda. A competência fica livre pra reimportar.'}
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancelar</AlertDialogCancel>
                          <AlertDialogAction onClick={() => excluir(item.id)}>Confirmar exclusão</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
