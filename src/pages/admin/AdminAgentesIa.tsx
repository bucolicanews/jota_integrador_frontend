import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useForm } from 'react-hook-form';
import { BrainCircuit, Loader2, Power, PowerOff, PlusCircle } from 'lucide-react';
import LayoutPrincipal from '../../components/layout/LayoutPrincipal';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { listarAgentes, criarAgente, atualizarAgente } from '../../servicos/agentesIa';
import { showError, showSuccess } from '../../utils/toast';

interface DadosFormulario {
  nome: string;
  slug: string;
  descricao: string;
  dominio: string;
  modeloLlm: string;
  systemPromptBase: string;
}

/**
 * Cadastro do agente em si (nome/domínio/modelo/system prompt). Fontes de conhecimento e
 * allowlist de contexto (agente_fontes/agente_contexto_permitido, as peças que de fato
 * controlam o que o agente pode ver -- docs/SEGURANCA.md do backend) ficam pra uma tela
 * própria depois -- escopo daqui é só criar/editar/ativar o agente.
 */
function FormAgente({ agenteInicial, onSaveComplete }: { agenteInicial?: any | null; onSaveComplete: () => void }) {
  const isEditing = !!agenteInicial;
  const [erroGeral, setErroGeral] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<DadosFormulario>({
    defaultValues: {
      nome: agenteInicial?.nome ?? '',
      slug: agenteInicial?.slug ?? '',
      descricao: agenteInicial?.descricao ?? '',
      dominio: agenteInicial?.dominio ?? '',
      modeloLlm: agenteInicial?.modeloLlm ?? 'claude-sonnet-5',
      systemPromptBase: agenteInicial?.systemPromptBase ?? '',
    },
  });

  async function aoSubmeter(dados: DadosFormulario) {
    setErroGeral(null);
    try {
      if (isEditing) {
        // slug é imutável depois de criado (mesma regra do backend) -- nunca reenviado aqui.
        const { slug: _slug, ...payload } = dados;
        await atualizarAgente(agenteInicial.id, payload);
      } else {
        await criarAgente(dados);
      }
      showSuccess(`Agente ${isEditing ? 'atualizado' : 'criado'} com sucesso.`);
      onSaveComplete();
    } catch (e: any) {
      setErroGeral(e.message ?? 'Não foi possível salvar o agente');
    }
  }

  return (
    <form onSubmit={handleSubmit(aoSubmeter)} className="space-y-3">
      <div className="space-y-1.5">
        <Label>Nome *</Label>
        <Input placeholder="Ex: Agente Contador" {...register('nome', { required: true, minLength: 3 })} />
        {errors.nome && <p className="text-xs text-destructive">Obrigatório (mín. 3 caracteres)</p>}
      </div>

      <div className="space-y-1.5">
        <Label>Slug *</Label>
        <Input
          placeholder="Ex: agente-contador"
          disabled={isEditing}
          {...register('slug', { required: true, pattern: /^[a-z0-9-]+$/ })}
        />
        {errors.slug && <p className="text-xs text-destructive">Só letras minúsculas, números e hífen</p>}
        {isEditing && <p className="text-xs text-muted-foreground">Slug não pode ser alterado depois de criado.</p>}
      </div>

      <div className="space-y-1.5">
        <Label>Descrição *</Label>
        <Textarea
          placeholder="O que esse agente faz e dentro de quais limites"
          rows={2}
          {...register('descricao', { required: true, minLength: 10 })}
        />
        {errors.descricao && <p className="text-xs text-destructive">Obrigatório (mín. 10 caracteres)</p>}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Domínio *</Label>
          <Input placeholder="Ex: contabil, fiscal, societario" {...register('dominio', { required: true, minLength: 2 })} />
          {errors.dominio && <p className="text-xs text-destructive">Obrigatório</p>}
        </div>
        <div className="space-y-1.5">
          <Label>Modelo LLM *</Label>
          <Input placeholder="Ex: claude-sonnet-5" {...register('modeloLlm', { required: true, minLength: 2 })} />
          {errors.modeloLlm && <p className="text-xs text-destructive">Obrigatório</p>}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>System prompt base *</Label>
        <p className="text-xs text-muted-foreground">
          Papel e limites do agente (ex: "responda só com base em IFRS/CPC vigentes, nunca cite dado de
          certificado/senha/CPF/CNPJ"). Fica combinado com as fontes aprovadas e o contexto liberado na hora da
          execução -- ver backend `src/agentes-ia/aplicacao/casos-de-uso/executar-agente.usecase.ts`.
        </p>
        <Textarea rows={5} {...register('systemPromptBase', { required: true, minLength: 20 })} />
        {errors.systemPromptBase && <p className="text-xs text-destructive">Obrigatório (mín. 20 caracteres)</p>}
      </div>

      {erroGeral && <p className="text-sm text-destructive">{erroGeral}</p>}

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {isEditing ? 'Salvar alterações' : 'Criar agente'}
      </Button>
    </form>
  );
}

export default function AdminAgentesIa() {
  const { usuario } = useSelector((state: any) => state.autenticacao);
  const podeVer = usuario?.papel === 'SUPER_ADMIN';

  const [agentes, setAgentes] = useState<any[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [dialogAberto, setDialogAberto] = useState(false);
  const [agenteParaEditar, setAgenteParaEditar] = useState<any | null>(null);
  const [processando, setProcessando] = useState<string | null>(null);

  function carregar() {
    setCarregando(true);
    listarAgentes()
      .then(setAgentes)
      .catch((e) => showError(e.message))
      .finally(() => setCarregando(false));
  }
  useEffect(() => {
    if (podeVer) carregar();
  }, [podeVer]);

  async function alternarAtivo(agente: any) {
    setProcessando(agente.id);
    try {
      await atualizarAgente(agente.id, { status: agente.status === 'ativo' ? 'inativo' : 'ativo' });
      showSuccess(agente.status === 'ativo' ? 'Agente desativado.' : 'Agente reativado.');
      carregar();
    } catch (e: any) {
      showError(e.message);
    } finally {
      setProcessando(null);
    }
  }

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
      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="flex items-center text-2xl font-bold md:text-3xl">
          <BrainCircuit className="mr-2 h-6 w-6" /> Agentes de IA
        </h1>
        <Button
          onClick={() => {
            setAgenteParaEditar(null);
            setDialogAberto(true);
          }}
        >
          <PlusCircle className="mr-2 h-4 w-4" /> Novo agente
        </Button>
      </div>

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
                    <TableHead>Nome</TableHead>
                    <TableHead>Domínio</TableHead>
                    <TableHead>Modelo</TableHead>
                    <TableHead className="w-[90px]">Status</TableHead>
                    <TableHead className="w-[120px] text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {agentes.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                        Nenhum agente cadastrado.
                      </TableCell>
                    </TableRow>
                  ) : (
                    agentes.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell className="font-medium">
                          {a.nome}
                          <div className="text-xs font-normal text-muted-foreground">{a.slug}</div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{a.dominio}</TableCell>
                        <TableCell className="font-mono text-sm text-muted-foreground">{a.modeloLlm}</TableCell>
                        <TableCell>
                          <Badge variant={a.status === 'ativo' ? 'success' : 'secondary'}>
                            {a.status === 'ativo' ? 'Ativo' : 'Inativo'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setAgenteParaEditar(a);
                                setDialogAberto(true);
                              }}
                            >
                              Editar
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 p-0"
                              onClick={() => alternarAtivo(a)}
                              disabled={processando === a.id}
                            >
                              {processando === a.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : a.status === 'ativo' ? (
                                <PowerOff className="h-3.5 w-3.5" />
                              ) : (
                                <Power className="h-3.5 w-3.5" />
                              )}
                            </Button>
                          </div>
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

      <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
        <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto md:max-w-[70%]">
          <DialogHeader>
            <DialogTitle>{agenteParaEditar ? 'Editar agente' : 'Novo agente'}</DialogTitle>
          </DialogHeader>
          <FormAgente
            agenteInicial={agenteParaEditar}
            onSaveComplete={() => {
              setDialogAberto(false);
              carregar();
            }}
          />
        </DialogContent>
      </Dialog>
    </LayoutPrincipal>
  );
}
