import { useEffect, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Loader2, Trash2, PlusCircle } from 'lucide-react';
import { listarFuncionarios, listarRubricas, calcularFolha, fecharFolha } from '../../servicos/folhaPagamento';
import { showError, showSuccess } from '../../utils/toast';

const ROTULOS_STATUS = { rascunho: 'Rascunho', sem_lancamento: 'Sem lançamento -- configure as contas', com_lancamento: 'Lançado' };

export default function SecaoCalcularFolha({ empresaId, aoAbrirConfiguracao }) {
  const [funcionarios, setFuncionarios] = useState([]);
  const [rubricas, setRubricas] = useState([]);
  const [calculando, setCalculando] = useState(false);
  const [fechando, setFechando] = useState(false);
  const [folha, setFolha] = useState(null);

  const { register, control, handleSubmit, watch } = useForm({
    defaultValues: { funcionarioId: '', competencia: '', itens: [] },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'itens' });

  useEffect(() => {
    listarFuncionarios(empresaId, true).then(setFuncionarios).catch((erro) => showError(erro.message));
    listarRubricas(empresaId, true).then(setRubricas).catch((erro) => showError(erro.message));
  }, [empresaId]);

  async function aoCalcular(dados) {
    if (!dados.funcionarioId || !dados.competencia) return;
    setCalculando(true);
    setFolha(null);
    try {
      const itens = dados.itens.filter((item) => item.rubricaId && item.valor).map((item) => ({ rubricaId: item.rubricaId, valor: Number(item.valor) }));
      const resultado = await calcularFolha(empresaId, dados.funcionarioId, { competencia: dados.competencia, itens });
      setFolha(resultado);
    } catch (erro) {
      showError(erro.message ?? 'Não foi possível calcular a folha');
    } finally {
      setCalculando(false);
    }
  }

  async function aoFechar() {
    if (!folha) return;
    setFechando(true);
    try {
      const resultado = await fecharFolha(empresaId, folha.id);
      setFolha(resultado);
      if (resultado.status === 'com_lancamento') showSuccess('Folha fechada -- títulos gerados em Contas a Pagar.');
      else showError('Sem configuração de lançamentos -- configure as contas e feche de novo.');
    } catch (erro) {
      showError(erro.message ?? 'Não foi possível fechar a folha');
    } finally {
      setFechando(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="space-y-4 p-4">
          <form onSubmit={handleSubmit(aoCalcular)} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Funcionário *</Label>
                <select {...register('funcionarioId', { required: true })} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  <option value="">Selecione...</option>
                  {funcionarios.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.nome}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Competência *</Label>
                <Input type="month" {...register('competencia', { required: true })} />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Itens avulsos (rubricas desta competência)</Label>
                <Button type="button" variant="outline" size="sm" onClick={() => append({ rubricaId: '', valor: '' })}>
                  <PlusCircle className="mr-2 h-3.5 w-3.5" /> Adicionar item
                </Button>
              </div>
              {rubricas.length === 0 && <p className="text-xs text-muted-foreground">Nenhuma rubrica cadastrada -- cadastre na aba "Rubricas" se precisar lançar algo além do salário.</p>}
              {fields.map((field, indice) => (
                <div key={field.id} className="flex items-end gap-2">
                  <div className="flex-1 space-y-1.5">
                    <select {...register(`itens.${indice}.rubricaId`)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                      <option value="">Selecione a rubrica...</option>
                      {rubricas.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.nome} ({r.tipo === 'provento' ? 'provento' : 'desconto'})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="w-32 space-y-1.5">
                    <Input type="number" step="0.01" min="0.01" placeholder="Valor" {...register(`itens.${indice}.valor`)} />
                  </div>
                  <Button type="button" variant="ghost" size="sm" className="h-10 w-10 p-0" onClick={() => remove(indice)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>

            <Button type="submit" disabled={calculando || !watch('funcionarioId') || !watch('competencia')} className="w-full sm:w-auto">
              {calculando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Calcular
            </Button>
          </form>
        </CardContent>
      </Card>

      {folha && (
        <Card>
          <CardContent className="space-y-2 p-4 text-sm">
            <p>
              Status: <strong>{ROTULOS_STATUS[folha.status] ?? folha.status}</strong>
            </p>
            <p>Proventos: <strong>{folha.proventosTotal.toFixed(2)}</strong></p>
            <p>INSS: <strong>{folha.inssEmpregadoValor.toFixed(2)}</strong></p>
            <p>IRRF: <strong>{folha.irrfValor.toFixed(2)}</strong></p>
            {folha.faltasValor > 0 && <p>Faltas: <strong>{folha.faltasValor.toFixed(2)}</strong></p>}
            <p>Líquido: <strong>{folha.liquido.toFixed(2)}</strong></p>
            <p>FGTS: <strong>{folha.fgtsValor.toFixed(2)}</strong></p>
            {folha.inssPatronalValor + folha.ratValor + folha.terceirosValor > 0 && (
              <p>
                Encargos patronais (INSS+RAT+terceiros): <strong>{(folha.inssPatronalValor + folha.ratValor + folha.terceirosValor).toFixed(2)}</strong>
              </p>
            )}

            {folha.status === 'sem_lancamento' && (
              <p className="text-destructive">
                Configure as contas na aba "Configuração" e feche de novo.{' '}
                {aoAbrirConfiguracao && (
                  <button type="button" className="underline" onClick={aoAbrirConfiguracao}>
                    Ir pra Configuração
                  </button>
                )}
              </p>
            )}

            {folha.status !== 'com_lancamento' && (
              <Button type="button" onClick={aoFechar} disabled={fechando} className="w-full sm:w-auto">
                {fechando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Fechar folha
              </Button>
            )}
            {folha.status === 'com_lancamento' && <p className="text-green-700">Títulos gerados -- confira em Contas a Pagar.</p>}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
