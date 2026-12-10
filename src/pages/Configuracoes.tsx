import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useForm } from 'react-hook-form';
import { CreditCard, Loader2, Settings } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  atualizarComissaoContratos,
  atualizarComissaoHonorarios,
  atualizarConfiguracaoPagbank,
  obterComissaoContratos,
  obterComissaoHonorarios,
  obterConfiguracaoPagbank,
} from '../servicos/configuracoesPlataforma';
import { showError, showSuccess } from '../utils/toast';

interface DadosComissao {
  comissaoHonorariosPct: number;
}

interface DadosComissaoContratos {
  comissaoContratosPct: number;
}

function CardComissaoHonorarios() {
  const [carregando, setCarregando] = useState(true);
  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm<DadosComissao>();

  function carregar() {
    setCarregando(true);
    obterComissaoHonorarios()
      .then((dados) => reset(dados))
      .catch((e) => showError(e.message))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, [reset]);

  async function aoSalvar(dados: DadosComissao) {
    try {
      await atualizarComissaoHonorarios(Number(dados.comissaoHonorariosPct));
      showSuccess('Comissão atualizada com sucesso.');
    } catch (e: any) {
      showError(e.message ?? 'Não foi possível atualizar a comissão');
    }
  }

  return (
    <Card className="w-full sm:flex-1">
      <CardHeader>
        <CardTitle className="text-base">Comissão de Honorários da Plataforma</CardTitle>
        <CardDescription>
          Percentual retido pela Jota sobre cada cobrança de honorário (contador → empresa cliente). Vale só pra
          cobranças novas -- as já emitidas mantêm o percentual congelado no momento da criação.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {carregando ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : (
          <form onSubmit={handleSubmit(aoSalvar)} className="space-y-3">
            <div className="space-y-1.5">
              <Label>Comissão (%)</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                max="100"
                {...register('comissaoHonorariosPct', { required: true, valueAsNumber: true, min: 0, max: 100 })}
              />
            </div>
            <Button type="submit" disabled={isSubmitting} className="w-full">
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

function CardComissaoContratos() {
  const [carregando, setCarregando] = useState(true);
  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm<DadosComissaoContratos>();

  function carregar() {
    setCarregando(true);
    obterComissaoContratos()
      .then((dados) => reset(dados))
      .catch((e) => showError(e.message))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, [reset]);

  async function aoSalvar(dados: DadosComissaoContratos) {
    try {
      await atualizarComissaoContratos(Number(dados.comissaoContratosPct));
      showSuccess('Comissão atualizada com sucesso.');
    } catch (e: any) {
      showError(e.message ?? 'Não foi possível atualizar a comissão');
    }
  }

  return (
    <Card className="w-full sm:flex-1">
      <CardHeader>
        <CardTitle className="text-base">Comissão de Contratos da Plataforma</CardTitle>
        <CardDescription>
          Percentual retido pela Jota sobre cada link de pagamento com split de parcela de Contas a Receber (contador
          ou empresa-cliente cobrando o próprio cliente, ou admin cobrando cliente direto). Vale só pra links novos --
          os já gerados mantêm o percentual congelado no momento da criação.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {carregando ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : (
          <form onSubmit={handleSubmit(aoSalvar)} className="space-y-3">
            <div className="space-y-1.5">
              <Label>Comissão (%)</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                max="100"
                {...register('comissaoContratosPct', { required: true, valueAsNumber: true, min: 0, max: 100 })}
              />
            </div>
            <Button type="submit" disabled={isSubmitting} className="w-full">
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

interface DadosPagbank {
  accountId: string;
  sandbox: boolean;
  splitHabilitado: boolean;
}

/**
 * Conta PagBank da própria plataforma (lado "casa" do split) -- diferente da conta que
 * cada contador cadastra em Minhas Licenças (CardConfiguracaoRecebimento), que é a conta
 * dele. O token de autenticação da API nunca fica aqui, só em PAGBANK_TOKEN/
 * PAGBANK_PLATFORM_TOKEN no .env do backend (ver PagbankConfigService) -- único gateway
 * de pagamento do sistema, mesmo tratamento de credencial sensível de qualquer outro.
 */
function CardConfiguracaoPagbank() {
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const { register, handleSubmit, reset, watch, setValue } = useForm<DadosPagbank>({
    defaultValues: { accountId: '', sandbox: true, splitHabilitado: false },
  });

  function carregar() {
    setCarregando(true);
    obterConfiguracaoPagbank()
      .then((dados: any) => reset({ accountId: dados.accountId ?? '', sandbox: dados.sandbox, splitHabilitado: dados.splitHabilitado }))
      .catch((e) => showError(e.message))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, [reset]);

  async function aoSalvar(dados: DadosPagbank) {
    setSalvando(true);
    try {
      await atualizarConfiguracaoPagbank({
        accountId: dados.accountId.trim() || null,
        sandbox: dados.sandbox,
        splitHabilitado: dados.splitHabilitado,
      });
      showSuccess('Configuração do PagBank atualizada.');
    } catch (e: any) {
      showError(e.message ?? 'Não foi possível atualizar a configuração do PagBank');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Card className="w-full sm:flex-1">
      <CardHeader>
        <CardTitle className="flex items-center text-base">
          <CreditCard className="mr-2 h-4 w-4" /> Conta PagBank da Plataforma
        </CardTitle>
        <CardDescription>
          Conta da própria Jota, lado "casa" do split quando um contador vende pacote com split automático. O token
          de autenticação da API fica só no servidor (.env), nunca aqui.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {carregando ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : (
          <form onSubmit={handleSubmit(aoSalvar)} className="space-y-4">
            <div className="space-y-1.5">
              <Label>ID da conta PagBank</Label>
              <Input placeholder="Encontrado no painel da própria PagBank" {...register('accountId')} />
            </div>
            <div className="flex items-center justify-between">
              <Label className="text-sm font-normal">Modo sandbox (testes)</Label>
              <Switch checked={watch('sandbox')} onCheckedChange={(v) => setValue('sandbox', v)} />
            </div>
            <div className="flex items-center justify-between">
              <Label className="text-sm font-normal">Split habilitado</Label>
              <Switch checked={watch('splitHabilitado')} onCheckedChange={(v) => setValue('splitHabilitado', v)} />
            </div>
            <Button type="submit" disabled={salvando} className="w-full">
              {salvando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

export default function Configuracoes() {
  const { usuario } = useSelector((state: any) => state.autenticacao);
  const podeVer = ['SUPER_ADMIN', 'ADMIN_FINANCEIRO'].includes(usuario?.papel);

  if (!usuario) return null;

  if (!podeVer) {
    return (
      <LayoutPrincipal>
        <p className="text-sm text-muted-foreground">Você não tem acesso a esta tela.</p>
      </LayoutPrincipal>
    );
  }

  return (
    <LayoutPrincipal>
      <h1 className="mb-6 flex items-center text-2xl font-bold md:text-3xl">
        <Settings className="mr-2 h-6 w-6" /> Configurações
      </h1>

      <div className="mx-auto max-w-3xl">
        <Tabs defaultValue="comissoes" className="w-full">
          <TabsList className="flex h-auto w-full flex-col items-center gap-1.5 sm:flex-row sm:flex-wrap sm:justify-start">
            <TabsTrigger value="comissoes" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
              Comissões
            </TabsTrigger>
            <TabsTrigger value="pagbank" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
              Conta PagBank
            </TabsTrigger>
          </TabsList>

          <TabsContent value="comissoes" className="mt-4">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
              <CardComissaoHonorarios />
              <CardComissaoContratos />
            </div>
          </TabsContent>

          <TabsContent value="pagbank" className="mt-4">
            <CardConfiguracaoPagbank />
          </TabsContent>
        </Tabs>
      </div>
    </LayoutPrincipal>
  );
}
