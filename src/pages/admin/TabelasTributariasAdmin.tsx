import { useEffect, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { Loader2, PlusCircle, Trash2, Landmark } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import LayoutPrincipal from '../../components/layout/LayoutPrincipal';
import { listarTabelasTributariasGlobais, criarTabelaTributariaGlobal, encerrarVigenciaTabelaTributariaGlobal } from '../../servicos/tabelasTributarias';
import { showError, showSuccess } from '../../utils/toast';

const TIPOS = [
  { valor: 'inss', rotulo: 'INSS (empregado) -- por faixa' },
  { valor: 'irrf', rotulo: 'IRRF -- por faixa + redutor' },
  { valor: 'fgts', rotulo: 'FGTS -- alíquota única' },
  { valor: 'inss_patronal', rotulo: 'INSS patronal -- alíquota única' },
];

export default function TabelasTributariasAdmin() {
  const [tabelas, setTabelas] = useState<any[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [processando, setProcessando] = useState<string | null>(null);

  const { register, control, handleSubmit, watch, reset, formState: { isSubmitting } } = useForm({
    defaultValues: {
      tipo: 'inss',
      vigenciaInicio: '',
      descricao: '',
      isencaoAte: '',
      redutorAte: '',
      redutorConstante: '',
      redutorCoeficiente: '',
      deducaoPorDependente: '',
      descontoSimplificado: '',
      aliquotaPercentual: '',
      faixas: [{ ordem: 1, valorDe: 0, valorAte: '', aliquotaPercentual: '', parcelaDeduzir: 0 }],
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'faixas' });
  const tipo = watch('tipo');
  const usaFaixas = tipo === 'inss' || tipo === 'irrf';

  function carregar() {
    setCarregando(true);
    listarTabelasTributariasGlobais()
      .then(setTabelas)
      .catch((erro) => showError(erro.message))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, []);

  async function aoCriar(dados: any) {
    try {
      let parametros: Record<string, number> = {};
      if (dados.tipo === 'irrf') {
        parametros = {
          isencao_ate: Number(dados.isencaoAte),
          redutor_ate: Number(dados.redutorAte),
          redutor_constante: Number(dados.redutorConstante),
          redutor_coeficiente: Number(dados.redutorCoeficiente),
          deducao_por_dependente: Number(dados.deducaoPorDependente),
          desconto_simplificado: Number(dados.descontoSimplificado),
        };
      } else if (dados.tipo === 'fgts' || dados.tipo === 'inss_patronal') {
        parametros = { aliquota_percentual: Number(dados.aliquotaPercentual) };
      }

      const faixas = usaFaixas
        ? dados.faixas.map((f: any) => ({ ordem: Number(f.ordem), valorDe: Number(f.valorDe), valorAte: f.valorAte === '' ? null : Number(f.valorAte), aliquotaPercentual: Number(f.aliquotaPercentual), parcelaDeduzir: Number(f.parcelaDeduzir) || 0 }))
        : [];

      await criarTabelaTributariaGlobal({ tipo: dados.tipo, vigenciaInicio: dados.vigenciaInicio, descricao: dados.descricao || null, parametros, faixas });
      showSuccess('Vigência criada.');
      reset();
      carregar();
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível criar a vigência');
    }
  }

  async function encerrar(id: string) {
    const vigenciaFim = window.prompt('Data de encerramento (AAAA-MM-DD):');
    if (!vigenciaFim) return;
    setProcessando(id);
    try {
      await encerrarVigenciaTabelaTributariaGlobal(id, vigenciaFim);
      showSuccess('Vigência encerrada.');
      carregar();
    } catch (erro: any) {
      showError(erro.message);
    } finally {
      setProcessando(null);
    }
  }

  return (
    <LayoutPrincipal>
      <h1 className="mb-6 flex items-center text-2xl font-bold md:text-3xl">
        <Landmark className="mr-2 h-6 w-6" /> Tabelas Tributárias (global)
      </h1>
      <p className="mb-6 text-sm text-muted-foreground">
        INSS/IRRF/FGTS/INSS patronal nacionais -- valem pra todas as empresas por padrão. Nunca edite uma vigência já criada: crie uma nova com a data
        certa e encerre a antiga, pra manter o histórico auditável do que foi usado em cada folha já calculada.
      </p>

      <Card className="mb-6">
        <CardContent className="p-4">
          <h2 className="mb-3 text-lg font-semibold">Nova vigência</h2>
          <form onSubmit={handleSubmit(aoCriar)} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Tipo *</Label>
                <select {...register('tipo')} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  {TIPOS.map((t) => (
                    <option key={t.valor} value={t.valor}>
                      {t.rotulo}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Vigência início *</Label>
                <Input type="date" {...register('vigenciaInicio', { required: true })} />
              </div>
              <div className="space-y-1.5">
                <Label>Descrição</Label>
                <Input {...register('descricao')} />
              </div>
            </div>

            {tipo === 'irrf' && (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Isenção até</Label>
                  <Input type="number" step="0.01" {...register('isencaoAte', { required: true })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Redutor até</Label>
                  <Input type="number" step="0.01" {...register('redutorAte', { required: true })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Redutor constante</Label>
                  <Input type="number" step="0.01" {...register('redutorConstante', { required: true })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Redutor coeficiente</Label>
                  <Input type="number" step="0.000001" {...register('redutorCoeficiente', { required: true })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Dedução por dependente</Label>
                  <Input type="number" step="0.01" {...register('deducaoPorDependente', { required: true })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Desconto simplificado</Label>
                  <Input type="number" step="0.01" {...register('descontoSimplificado', { required: true })} />
                </div>
              </div>
            )}

            {(tipo === 'fgts' || tipo === 'inss_patronal') && (
              <div className="w-48 space-y-1.5">
                <Label>Alíquota (%)</Label>
                <Input type="number" step="0.01" {...register('aliquotaPercentual', { required: true })} />
              </div>
            )}

            {usaFaixas && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Faixas</Label>
                  <Button type="button" variant="outline" size="sm" onClick={() => append({ ordem: fields.length + 1, valorDe: 0, valorAte: '', aliquotaPercentual: '', parcelaDeduzir: 0 })}>
                    <PlusCircle className="mr-2 h-3.5 w-3.5" /> Adicionar faixa
                  </Button>
                </div>
                {fields.map((field, indice) => (
                  <div key={field.id} className="grid grid-cols-5 items-end gap-2">
                    <Input type="number" placeholder="Ordem" {...register(`faixas.${indice}.ordem`)} />
                    <Input type="number" step="0.01" placeholder="Valor de" {...register(`faixas.${indice}.valorDe`)} />
                    <Input type="number" step="0.01" placeholder="Valor até (vazio = sem teto)" {...register(`faixas.${indice}.valorAte`)} />
                    <Input type="number" step="0.01" placeholder="Alíquota %" {...register(`faixas.${indice}.aliquotaPercentual`)} />
                    <div className="flex gap-2">
                      <Input type="number" step="0.01" placeholder="Parcela deduzir" {...register(`faixas.${indice}.parcelaDeduzir`)} />
                      <Button type="button" variant="ghost" size="sm" className="h-10 w-10 p-0" onClick={() => remove(indice)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Criar vigência
            </Button>
          </form>
        </CardContent>
      </Card>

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
                    <TableHead>Tipo</TableHead>
                    <TableHead>Vigência início</TableHead>
                    <TableHead>Vigência fim</TableHead>
                    <TableHead>Descrição</TableHead>
                    <TableHead className="w-[100px] text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tabelas.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                        Nenhuma tabela cadastrada.
                      </TableCell>
                    </TableRow>
                  ) : (
                    tabelas.map((t: any) => (
                      <TableRow key={t.id}>
                        <TableCell className="font-medium">{t.tipo}</TableCell>
                        <TableCell className="text-sm">{t.vigenciaInicio}</TableCell>
                        <TableCell className="text-sm">
                          {t.vigenciaFim ?? <Badge variant="success">Vigente</Badge>}
                        </TableCell>
                        <TableCell className="text-sm">{t.descricao ?? '—'}</TableCell>
                        <TableCell className="text-right">
                          {!t.vigenciaFim && (
                            <Button size="sm" variant="outline" onClick={() => encerrar(t.id)} disabled={processando === t.id}>
                              {processando === t.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Encerrar'}
                            </Button>
                          )}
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
    </LayoutPrincipal>
  );
}
