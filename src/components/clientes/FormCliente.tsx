import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Loader2 } from 'lucide-react';
import { criarCliente, atualizarCliente } from '../../servicos/clientes';
import { consultarCnpj } from '../../servicos/consultaCnpj';
import { showError, showSuccess } from '../../utils/toast';
import { buscarCep } from '../../utils/viaCep';
import { validarCpfOuCnpj } from '../../utils/validarCpfOuCnpj';

function formatarCep(valor: string) {
  const digitos = valor.replace(/\D/g, '');
  return digitos.length <= 8 ? digitos.replace(/(\d{5})(\d{0,3})/, (_, a, b) => (b ? `${a}-${b}` : a)) : valor;
}

type TipoPessoaCliente = 'fisica' | 'juridica';

interface Cliente {
  // Ausente = só prefill (criação nova), nunca edição -- ver isEditing abaixo.
  id?: string;
  nome: string;
  razaoSocial: string | null;
  documento: string | null;
  email: string | null;
  telefone: string | null;
  cep: string | null;
  endereco: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  estado: string | null;
  tipoPessoa?: TipoPessoaCliente;
  socioNome?: string | null;
  socioDocumento?: string | null;
  // Só relevante em criação via "Virar cliente" (ContabilEmpresas) -- nunca editável no
  // formulário, só passado adiante pro backend revalidar posse e gravar o vínculo.
  empresaVinculadaId?: string | null;
}

interface DadosFormulario {
  nome: string;
  razaoSocial: string;
  documento: string;
  email: string;
  telefone: string;
  cep: string;
  endereco: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  estado: string;
  tipoPessoa: TipoPessoaCliente;
  socioNome: string;
  socioDocumento: string;
}

interface FormClienteProps {
  empresaId: string;
  clienteInicial?: Cliente | null;
  onSaveComplete: (clienteSalvo?: Cliente) => void;
}

export default function FormCliente({ empresaId, clienteInicial, onSaveComplete }: FormClienteProps) {
  // clienteInicial sem `id` é só prefill (ex: "virar cliente" a partir de uma empresa já
  // cadastrada, ver ContabilEmpresas) -- continua criando um cliente novo, não editando.
  const isEditing = !!clienteInicial?.id;
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [buscandoCnpj, setBuscandoCnpj] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<DadosFormulario>({
    defaultValues: {
      nome: clienteInicial?.nome ?? '',
      razaoSocial: clienteInicial?.razaoSocial ?? '',
      documento: clienteInicial?.documento ?? '',
      email: clienteInicial?.email ?? '',
      telefone: clienteInicial?.telefone ?? '',
      cep: clienteInicial?.cep ?? '',
      endereco: clienteInicial?.endereco ?? '',
      numero: clienteInicial?.numero ?? '',
      complemento: clienteInicial?.complemento ?? '',
      bairro: clienteInicial?.bairro ?? '',
      cidade: clienteInicial?.cidade ?? '',
      estado: clienteInicial?.estado ?? '',
      tipoPessoa: clienteInicial?.tipoPessoa ?? 'juridica',
      socioNome: clienteInicial?.socioNome ?? '',
      socioDocumento: clienteInicial?.socioDocumento ?? '',
    },
  });

  const tipoPessoa = watch('tipoPessoa');

  async function aoMudarCep(evento: React.ChangeEvent<HTMLInputElement>) {
    const formatado = formatarCep(evento.target.value);
    setValue('cep', formatado);

    if (formatado.replace(/\D/g, '').length !== 8) return;
    setBuscandoCep(true);
    const endereco = await buscarCep(formatado);
    setBuscandoCep(false);
    if (!endereco) return;
    setValue('endereco', endereco.logradouro, { shouldDirty: true });
    setValue('bairro', endereco.bairro, { shouldDirty: true });
    setValue('cidade', endereco.cidade, { shouldDirty: true });
    setValue('estado', endereco.estado, { shouldDirty: true });
  }

  async function aoClicarBuscarCnpj() {
    const documento = watch('documento');
    const digitos = (documento ?? '').replace(/\D/g, '');
    if (digitos.length !== 14) return;

    setBuscandoCnpj(true);
    try {
      const dados = await consultarCnpj(digitos);
      setValue('razaoSocial', dados.razaoSocial, { shouldDirty: true });
      if (dados.cep) setValue('cep', dados.cep, { shouldDirty: true });
      if (dados.logradouro) setValue('endereco', dados.logradouro, { shouldDirty: true });
      if (dados.numero) setValue('numero', dados.numero, { shouldDirty: true });
      if (dados.complemento) setValue('complemento', dados.complemento, { shouldDirty: true });
      if (dados.bairro) setValue('bairro', dados.bairro, { shouldDirty: true });
      if (dados.cidade) setValue('cidade', dados.cidade, { shouldDirty: true });
      if (dados.estado) setValue('estado', dados.estado, { shouldDirty: true });
      if (dados.telefone) setValue('telefone', dados.telefone, { shouldDirty: true });
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível consultar o CNPJ');
    } finally {
      setBuscandoCnpj(false);
    }
  }

  async function aoSubmeter(dados: DadosFormulario) {
    setErroGeral(null);
    const payload = {
      nome: dados.nome,
      razaoSocial: dados.razaoSocial || null,
      documento: dados.documento || null,
      email: dados.email || null,
      telefone: dados.telefone || null,
      cep: dados.cep || null,
      endereco: dados.endereco || null,
      numero: dados.numero || null,
      complemento: dados.complemento || null,
      bairro: dados.bairro || null,
      cidade: dados.cidade || null,
      estado: dados.estado || null,
      tipoPessoa: dados.tipoPessoa,
      // Sócio administrador só existe pra pessoa jurídica -- PF nunca grava esses campos,
      // mesmo que tenham sobrado preenchidos de uma troca de tipo no formulário.
      socioNome: dados.tipoPessoa === 'juridica' ? dados.socioNome || null : null,
      socioDocumento: dados.tipoPessoa === 'juridica' ? dados.socioDocumento || null : null,
    };
    try {
      if (isEditing && clienteInicial?.id) {
        await atualizarCliente(empresaId, clienteInicial.id, payload);
        showSuccess('Cliente atualizado com sucesso.');
        onSaveComplete({ ...clienteInicial, ...payload });
      } else {
        const clienteCriado = await criarCliente(empresaId, {
          ...payload,
          ...(clienteInicial?.empresaVinculadaId ? { empresaVinculadaId: clienteInicial.empresaVinculadaId } : {}),
        });
        showSuccess('Cliente criado com sucesso.');
        onSaveComplete(clienteCriado);
      }
    } catch (erro: any) {
      setErroGeral(erro.message ?? 'Não foi possível salvar o cliente');
    }
  }

  return (
    <form onSubmit={handleSubmit(aoSubmeter)} className="space-y-3">
      <div className="space-y-1.5">
        <Label>Tipo de pessoa *</Label>
        <div className="flex gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input type="radio" value="fisica" {...register('tipoPessoa', { required: true })} />
            Pessoa física
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="radio" value="juridica" {...register('tipoPessoa', { required: true })} />
            Pessoa jurídica
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Nome *</Label>
          <Input {...register('nome', { required: true, minLength: 1 })} />
          {errors.nome && <p className="text-xs text-destructive">Obrigatório</p>}
        </div>
        <div className="space-y-1.5">
          <Label>Razão social{tipoPessoa === 'juridica' && ' *'}</Label>
          <Input {...register('razaoSocial', { required: tipoPessoa === 'juridica' })} />
          {errors.razaoSocial && <p className="text-xs text-destructive">Obrigatório pra pessoa jurídica</p>}
        </div>
      </div>

      {tipoPessoa === 'juridica' && (
        <>
          <Separator />
          <p className="text-sm font-semibold">Sócio administrador</p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Nome do sócio administrador *</Label>
              <Input {...register('socioNome', { required: tipoPessoa === 'juridica' })} />
              {errors.socioNome && <p className="text-xs text-destructive">Obrigatório pra pessoa jurídica</p>}
            </div>
            <div className="space-y-1.5">
              <Label>CPF do sócio administrador *</Label>
              <Input {...register('socioDocumento', { required: tipoPessoa === 'juridica', validate: (v) => tipoPessoa !== 'juridica' || !v || validarCpfOuCnpj(v) || 'CPF inválido' })} />
              {errors.socioDocumento && <p className="text-xs text-destructive">{errors.socioDocumento.message ?? 'Obrigatório pra pessoa jurídica'}</p>}
            </div>
          </div>
        </>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="space-y-1.5">
          <Label>CPF/CNPJ</Label>
          <div className="flex gap-2">
            <Input {...register('documento', { validate: (v) => !v || validarCpfOuCnpj(v) || 'CPF/CNPJ inválido' })} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={buscandoCnpj || (watch('documento') ?? '').replace(/\D/g, '').length !== 14}
              onClick={aoClicarBuscarCnpj}
            >
              {buscandoCnpj ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Buscar'}
            </Button>
          </div>
          {errors.documento && <p className="text-xs text-destructive">{errors.documento.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label>E-mail</Label>
          <Input type="email" {...register('email')} />
          {errors.email && <p className="text-xs text-destructive">E-mail inválido</p>}
        </div>
        <div className="space-y-1.5">
          <Label>Telefone</Label>
          <Input {...register('telefone')} />
        </div>
      </div>

      <Separator />
      <p className="text-sm font-semibold">Endereço (opcional)</p>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="space-y-1.5">
          <Label>CEP</Label>
          <Input {...register('cep')} onChange={aoMudarCep} maxLength={9} />
          {buscandoCep && <p className="text-xs text-muted-foreground">Buscando endereço...</p>}
        </div>
        <div className="space-y-1.5 md:col-span-2">
          <Label>Endereço</Label>
          <Input {...register('endereco')} />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="space-y-1.5">
          <Label>Número</Label>
          <Input {...register('numero')} />
        </div>
        <div className="space-y-1.5">
          <Label>Complemento</Label>
          <Input {...register('complemento')} />
        </div>
        <div className="space-y-1.5">
          <Label>Bairro</Label>
          <Input {...register('bairro')} />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="space-y-1.5 md:col-span-2">
          <Label>Cidade</Label>
          <Input {...register('cidade')} />
        </div>
        <div className="space-y-1.5">
          <Label>UF</Label>
          <Input maxLength={2} {...register('estado')} />
        </div>
      </div>

      {erroGeral && <p className="text-sm text-destructive">{erroGeral}</p>}

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {isEditing ? 'Salvar alterações' : 'Criar cliente'}
      </Button>
    </form>
  );
}
