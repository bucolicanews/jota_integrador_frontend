import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { Loader2 } from 'lucide-react';
import { criarRubrica, atualizarRubrica } from '../../servicos/folhaPagamento';
import { listarPlanoContas } from '../../servicos/planoContas';
import { showError, showSuccess } from '../../utils/toast';

const FLAGS_INCIDENCIA = [
  { campo: 'incideInss', rotulo: 'Incide INSS' },
  { campo: 'incideIrrf', rotulo: 'Incide IRRF' },
  { campo: 'incideFgts', rotulo: 'Incide FGTS' },
  { campo: 'incideFerias', rotulo: 'Incide férias (metadado -- cálculo de férias ainda não existe)' },
  { campo: 'incideDecimoTerceiro', rotulo: 'Incide 13º (metadado -- cálculo de 13º ainda não existe)' },
];

export default function FormRubricaFolha({ empresaId, rubricaInicial, onSaveComplete }) {
  const isEditing = !!rubricaInicial;
  const [erroGeral, setErroGeral] = useState(null);
  const [contas, setContas] = useState([]);

  useEffect(() => {
    listarPlanoContas(empresaId).then(setContas).catch((erro) => showError(erro.message));
  }, [empresaId]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      nome: rubricaInicial?.nome ?? '',
      tipo: rubricaInicial?.tipo ?? 'provento',
      incideInss: rubricaInicial?.incideInss ?? false,
      incideIrrf: rubricaInicial?.incideIrrf ?? false,
      incideFgts: rubricaInicial?.incideFgts ?? false,
      incideFerias: rubricaInicial?.incideFerias ?? false,
      incideDecimoTerceiro: rubricaInicial?.incideDecimoTerceiro ?? false,
      contaDespesaId: rubricaInicial?.contaDespesaId ?? '',
      contaPassivoId: rubricaInicial?.contaPassivoId ?? '',
    },
  });

  const tipo = watch('tipo');
  const contasAnaliticas = contas.filter((c) => !c.sintetica && c.ativa);
  const contasDespesa = contasAnaliticas.filter((c) => c.grupo === 'despesa');
  const contasPassivo = contasAnaliticas.filter((c) => c.grupo === 'passivo');

  async function aoSubmeter(dados) {
    setErroGeral(null);
    const payload = {
      nome: dados.nome,
      incideInss: tipo === 'provento' ? dados.incideInss : false,
      incideIrrf: tipo === 'provento' ? dados.incideIrrf : false,
      incideFgts: tipo === 'provento' ? dados.incideFgts : false,
      incideFerias: tipo === 'provento' ? dados.incideFerias : false,
      incideDecimoTerceiro: tipo === 'provento' ? dados.incideDecimoTerceiro : false,
      contaDespesaId: dados.contaDespesaId || null,
      contaPassivoId: dados.contaPassivoId || null,
    };
    try {
      if (isEditing) {
        await atualizarRubrica(empresaId, rubricaInicial.id, payload);
      } else {
        await criarRubrica(empresaId, { ...payload, tipo: dados.tipo });
      }
      showSuccess(`Rubrica ${isEditing ? 'atualizada' : 'criada'} com sucesso.`);
      onSaveComplete();
    } catch (erro) {
      setErroGeral(erro.message ?? 'Não foi possível salvar a rubrica');
    }
  }

  return (
    <form onSubmit={handleSubmit(aoSubmeter)} className="space-y-3">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Nome *</Label>
          <Input {...register('nome', { required: true, minLength: 1 })} />
          {errors.nome && <p className="text-xs text-destructive">Obrigatório</p>}
        </div>
        <div className="space-y-1.5">
          <Label>Tipo *</Label>
          <select {...register('tipo')} disabled={isEditing} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
            <option value="provento">Provento (remuneração)</option>
            <option value="desconto">Desconto</option>
          </select>
        </div>
      </div>

      {tipo === 'provento' && (
        <>
          <Separator />
          <p className="text-sm font-semibold">Incidência (o que essa remuneração conta na base de)</p>
          <div className="space-y-2">
            {FLAGS_INCIDENCIA.map((flag) => (
              <div key={flag.campo} className="flex items-center justify-between gap-3">
                <Label className="text-sm">{flag.rotulo}</Label>
                <Switch checked={watch(flag.campo)} onCheckedChange={(v) => setValue(flag.campo, v)} />
              </div>
            ))}
          </div>
        </>
      )}

      <Separator />
      <p className="text-sm font-semibold">Lançamento contábil (opcional)</p>
      <p className="text-xs text-muted-foreground">
        Preencha as 2 contas pra essa rubrica gerar título próprio ao fechar a folha (débito despesa, crédito passivo). Deixe em branco pra só afetar os
        totais, sem lançamento.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Conta de despesa (débito)</Label>
          <select {...register('contaDespesaId')} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
            <option value="">Nenhuma</option>
            {contasDespesa.map((c) => (
              <option key={c.id} value={c.id}>
                {c.codigo} -- {c.nome}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label>Conta de passivo (crédito)</Label>
          <select {...register('contaPassivoId')} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
            <option value="">Nenhuma</option>
            {contasPassivo.map((c) => (
              <option key={c.id} value={c.id}>
                {c.codigo} -- {c.nome}
              </option>
            ))}
          </select>
        </div>
      </div>

      {erroGeral && <p className="text-sm text-destructive">{erroGeral}</p>}

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {isEditing ? 'Salvar alterações' : 'Criar rubrica'}
      </Button>
    </form>
  );
}
