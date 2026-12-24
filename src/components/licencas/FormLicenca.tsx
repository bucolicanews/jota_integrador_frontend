import { useEffect, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { Loader2, PlusCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { criarQuadro, listarModelosQuadroTarefas, listarQuadros } from '../../servicos/tarefas';
import { criarLicenca, atualizarLicenca } from '../../servicos/licencas';
import { showError, showSuccess } from '../../utils/toast';

/** Criar quadro sem sair do form de licença -- pedido explícito 2026-12-24: usuário não achava onde usar um modelo global na hora de montar a licença, só via existente "Quadros" em Tarefas. */
function CriarQuadroInline({ empresaId, onCriado }: { empresaId: string; onCriado: (quadro: any) => void }) {
  const [aberto, setAberto] = useState(false);
  const [modelos, setModelos] = useState<any[]>([]);
  const [nome, setNome] = useState('');
  const [modeloId, setModeloId] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    listarModelosQuadroTarefas()
      .then(setModelos)
      .catch(() => {});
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
      const quadro = await criarQuadro(empresaId, nomeFinal, modeloId || undefined);
      onCriado(quadro);
      setAberto(false);
      setNome('');
      setModeloId('');
    } catch (e: any) {
      showError(e.message ?? 'Não foi possível criar o quadro');
    } finally {
      setSalvando(false);
    }
  }

  if (!aberto) {
    return (
      <Button type="button" size="sm" variant="outline" onClick={() => setAberto(true)}>
        <PlusCircle className="mr-1.5 h-3.5 w-3.5" /> Criar quadro a partir de um modelo
      </Button>
    );
  }

  return (
    <div className="space-y-2 rounded-md border p-2">
      <Input placeholder="Nome do novo quadro" value={nome} onChange={(e) => setNome(e.target.value)} />
      <Select value={modeloId || '__nenhum__'} onValueChange={(v) => setModeloId(v === '__nenhum__' ? '' : v)}>
        <SelectTrigger>
          <SelectValue placeholder="Usar modelo (opcional)" />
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
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="ghost" onClick={() => setAberto(false)}>
          Cancelar
        </Button>
        <Button type="button" size="sm" className="flex-1" disabled={salvando || (!nome.trim() && !modeloId)} onClick={criar}>
          {salvando && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
          Criar quadro
        </Button>
      </div>
    </div>
  );
}

const OPCOES_FREQUENCIA = [
  { valor: 'mensal', rotulo: 'Mensal' },
  { valor: 'bimestral', rotulo: 'Bimestral' },
  { valor: 'trimestral', rotulo: 'Trimestral' },
  { valor: 'semestral', rotulo: 'Semestral' },
  { valor: 'anual', rotulo: 'Anual' },
  { valor: 'personalizada', rotulo: 'Personalizada (dias)' },
];

interface Licenca {
  id: string;
  nome: string;
  descricao: string | null;
  frequencia: string;
  intervaloDias: number | null;
  diasAntecedenciaAlerta: number;
  quadroId: string;
  colunaInicialId: string;
}

interface DadosFormulario {
  nome: string;
  descricao: string;
  frequencia: string;
  intervaloDias: string;
  proximoVencimento: string;
  diasAntecedenciaAlerta: string;
  quadroId: string;
  colunaInicialId: string;
}

interface FormLicencaProps {
  empresaId: string;
  licencaInicial?: Licenca | null;
  onSaveComplete: () => void;
}

export default function FormLicenca({ empresaId, licencaInicial, onSaveComplete }: FormLicencaProps) {
  const isEditing = !!licencaInicial;
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [quadros, setQuadros] = useState<any[]>([]);
  const [carregandoQuadros, setCarregandoQuadros] = useState(true);

  function carregarQuadros() {
    listarQuadros(empresaId)
      .then(setQuadros)
      .finally(() => setCarregandoQuadros(false));
  }
  useEffect(carregarQuadros, [empresaId]);

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<DadosFormulario>({
    defaultValues: {
      nome: licencaInicial?.nome ?? '',
      descricao: licencaInicial?.descricao ?? '',
      frequencia: licencaInicial?.frequencia ?? 'mensal',
      intervaloDias: licencaInicial?.intervaloDias ? String(licencaInicial.intervaloDias) : '',
      proximoVencimento: '',
      diasAntecedenciaAlerta: licencaInicial ? String(licencaInicial.diasAntecedenciaAlerta) : '30',
      quadroId: licencaInicial?.quadroId ?? '',
      colunaInicialId: licencaInicial?.colunaInicialId ?? '',
    },
  });

  const frequencia = watch('frequencia');
  const quadroId = watch('quadroId');
  const colunasDoQuadro = quadros.find((q) => q.id === quadroId)?.colunas ?? [];

  async function aoSubmeter(dados: DadosFormulario) {
    setErroGeral(null);
    try {
      if (isEditing) {
        await atualizarLicenca(empresaId, licencaInicial.id, {
          nome: dados.nome,
          descricao: dados.descricao || null,
          frequencia: dados.frequencia,
          intervaloDias: dados.frequencia === 'personalizada' ? Number(dados.intervaloDias) : null,
          diasAntecedenciaAlerta: Number(dados.diasAntecedenciaAlerta),
          quadroId: dados.quadroId,
          colunaInicialId: dados.colunaInicialId,
        });
      } else {
        await criarLicenca(empresaId, {
          nome: dados.nome,
          descricao: dados.descricao || null,
          frequencia: dados.frequencia,
          intervaloDias: dados.frequencia === 'personalizada' ? Number(dados.intervaloDias) : null,
          proximoVencimento: dados.proximoVencimento,
          diasAntecedenciaAlerta: Number(dados.diasAntecedenciaAlerta),
          quadroId: dados.quadroId,
          colunaInicialId: dados.colunaInicialId,
        });
      }
      showSuccess(`Licença ${isEditing ? 'atualizada' : 'criada'} com sucesso.`);
      onSaveComplete();
    } catch (erro: any) {
      setErroGeral(erro.message ?? 'Não foi possível salvar a licença');
    }
  }

  if (carregandoQuadros) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(aoSubmeter)} className="space-y-3">
      <div className="space-y-1.5">
        <Label>Nome *</Label>
        <Input placeholder="Ex: Licença da Vigilância Sanitária" {...register('nome', { required: true, minLength: 2 })} />
        {errors.nome && <p className="text-xs text-destructive">Obrigatório (mínimo 2 caracteres)</p>}
      </div>

      <div className="space-y-1.5">
        <Label>Descrição</Label>
        <Textarea rows={3} placeholder="Detalhes sobre a licença" {...register('descricao')} />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex-1 space-y-1.5">
          <Label>Frequência *</Label>
          <Controller
            control={control}
            name="frequencia"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OPCOES_FREQUENCIA.map((opcao) => (
                    <SelectItem key={opcao.valor} value={opcao.valor}>
                      {opcao.rotulo}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>
        {frequencia === 'personalizada' && (
          <div className="flex-1 space-y-1.5">
            <Label>Intervalo (dias) *</Label>
            <Input type="number" min={1} max={3650} {...register('intervaloDias', { required: frequencia === 'personalizada' })} />
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        {!isEditing && (
          <div className="flex-1 space-y-1.5">
            <Label>Primeiro vencimento *</Label>
            <Input type="date" {...register('proximoVencimento', { required: !isEditing })} />
            {errors.proximoVencimento && <p className="text-xs text-destructive">Obrigatório</p>}
          </div>
        )}
        <div className="flex-1 space-y-1.5">
          <Label>Antecedência do alerta (dias) *</Label>
          <Input type="number" min={0} max={365} {...register('diasAntecedenciaAlerta', { required: true })} />
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex-1 space-y-1.5">
          <Label>Quadro de destino *</Label>
          <Controller
            control={control}
            name="quadroId"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione um quadro" />
                </SelectTrigger>
                <SelectContent>
                  {quadros.map((quadro) => (
                    <SelectItem key={quadro.id} value={quadro.id}>
                      {quadro.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          <CriarQuadroInline
            empresaId={empresaId}
            onCriado={(quadro) => {
              setQuadros((atual) => [...atual, quadro]);
              setValue('quadroId', quadro.id);
              setValue('colunaInicialId', quadro.colunas[0]?.id ?? '');
            }}
          />
        </div>
        <div className="flex-1 space-y-1.5">
          <Label>Coluna inicial *</Label>
          <Controller
            control={control}
            name="colunaInicialId"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange} disabled={!quadroId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione uma coluna" />
                </SelectTrigger>
                <SelectContent>
                  {colunasDoQuadro.map((coluna: any) => (
                    <SelectItem key={coluna.id} value={coluna.id}>
                      {coluna.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>
      </div>

      {erroGeral && <p className="text-sm text-destructive">{erroGeral}</p>}

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {isEditing ? 'Salvar alterações' : 'Criar licença'}
      </Button>
    </form>
  );
}
