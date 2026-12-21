import { useEffect, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { CreditCard, Loader2, Power, PowerOff, PlusCircle, Trash2 } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  atualizarPlano,
  criarPlano,
  definirConsultaIncluida,
  listarConsultasIncluidas,
  listarPlanos,
  removerConsultaIncluida,
} from '../servicos/planos';
import { listarCatalogoPermissoes } from '../servicos/usuarios';
import { obterEmpresaInterna } from '../servicos/empresas';
import { listarPlanosRevendaCreditos, criarPlanoRevendaCredito, atualizarPlanoRevendaCredito } from '../servicos/assinatura';
import { MODULOS_DISPONIVEIS } from '../constantes/modulosLicenciaveis';
import { SISTEMAS_SERPRO } from '../constantes/sistemasSerpro';
import { showError, showSuccess } from '../utils/toast';

/**
 * Plano de revenda do contador INTERNO da plataforma (interna_plataforma, resolvido via
 * obterEmpresaInterna) -- mesmo mecanismo de contadores/:id/planos-revenda-creditos que
 * qualquer contador usa pra precificar pros próprios clientes, aqui reaproveitado pra
 * plataforma vender direto (sem contador no meio) pras empresas da própria carteira interna.
 * Backend já trata plataforma como dono de qualquer contadorId (PlanosRevendaCreditosController.exigirPosse),
 * não precisou de endpoint novo.
 */
function DialogVendaDireta({ plano, contadorId, planoRevenda, aberto, onFechar, onSalvo }: {
  plano: any;
  contadorId: string | null;
  planoRevenda: any | null;
  aberto: boolean;
  onFechar: () => void;
  onSalvo: () => void;
}) {
  const [valorVenda, setValorVenda] = useState('');
  const [nome, setNome] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    setValorVenda(planoRevenda ? String(planoRevenda.valorVenda) : String(plano?.preco ?? ''));
    setNome(planoRevenda?.nome ?? '');
  }, [aberto, planoRevenda, plano]);

  async function aoSalvar() {
    if (!contadorId) return;
    const valor = Number(valorVenda.replace(',', '.'));
    if (!valor || valor <= 0) {
      showError('Informe um valor de venda válido');
      return;
    }
    setSalvando(true);
    try {
      if (planoRevenda) {
        await atualizarPlanoRevendaCredito(contadorId, planoRevenda.id, { nome: nome || null, valorVenda: valor });
      } else {
        await criarPlanoRevendaCredito(contadorId, { planoId: plano.id, nome: nome || null, valorVenda: valor });
      }
      showSuccess('Preço de venda direta salvo.');
      onSalvo();
    } catch (e: any) {
      showError(e.message);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Venda direta da plataforma -- {plano?.nome}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          Preço que a própria plataforma cobra, sem passar por nenhum contador -- só vale pras empresas da carteira
          interna (contador interna_plataforma). Deixe em branco / remova o plano de revenda pra não vender direto.
        </p>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Nome de exibição (opcional)</Label>
            <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder={plano?.nome} />
          </div>
          <div className="space-y-1.5">
            <Label>Valor de venda *</Label>
            <Input value={valorVenda} onChange={(e) => setValorVenda(e.target.value)} placeholder="0,00" />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onFechar}>Cancelar</Button>
          <Button onClick={aoSalvar} disabled={salvando}>
            {salvando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Salvar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface DadosFormulario {
  nome: string;
  descricao: string;
  modulos: string[];
  permissoesPadrao: string[];
  preco: number;
  periodicidade: 'mensal' | 'anual';
  dataValidade: string;
  gratuito: boolean;
}

function FormPlano({ planoInicial, onSaveComplete }: { planoInicial?: any | null; onSaveComplete: () => void }) {
  const isEditing = !!planoInicial;
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [catalogoPermissoes, setCatalogoPermissoes] = useState<any[]>([]);

  useEffect(() => {
    listarCatalogoPermissoes()
      .then(setCatalogoPermissoes)
      .catch(() => setCatalogoPermissoes([]));
  }, []);

  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<DadosFormulario>({
    defaultValues: {
      nome: planoInicial?.nome ?? '',
      descricao: planoInicial?.descricao ?? '',
      modulos: planoInicial?.modulos ?? [],
      permissoesPadrao: planoInicial?.permissoesPadrao ?? [],
      preco: planoInicial?.preco ?? 0,
      periodicidade: planoInicial?.periodicidade ?? 'mensal',
      dataValidade: planoInicial?.dataValidade ?? '',
      gratuito: planoInicial?.gratuito ?? false,
    },
  });

  const gratuito = watch('gratuito');

  const permissoesPorRecurso = catalogoPermissoes.reduce<Record<string, any[]>>((acc, p) => {
    if (!acc[p.recurso]) acc[p.recurso] = [];
    acc[p.recurso].push(p);
    return acc;
  }, {});

  async function aoSubmeter(dados: DadosFormulario) {
    setErroGeral(null);
    const payload = {
      nome: dados.nome,
      descricao: dados.descricao || null,
      modulos: dados.modulos ?? [],
      permissoesPadrao: dados.permissoesPadrao ?? [],
      preco: dados.gratuito ? 0 : dados.preco,
      periodicidade: dados.periodicidade,
      dataValidade: dados.dataValidade || null,
      gratuito: dados.gratuito,
    };
    try {
      if (isEditing) {
        await atualizarPlano(planoInicial.id, payload);
      } else {
        await criarPlano(payload);
      }
      showSuccess(`Plano ${isEditing ? 'atualizado' : 'criado'} com sucesso.`);
      onSaveComplete();
    } catch (e: any) {
      setErroGeral(e.message ?? 'Não foi possível salvar o plano');
    }
  }

  return (
    <form onSubmit={handleSubmit(aoSubmeter)} className="space-y-3">
      <div className="space-y-1.5">
        <Label>Nome *</Label>
        <Input placeholder="Ex: Plano Essencial" {...register('nome', { required: true, minLength: 2 })} />
        {errors.nome && <p className="text-xs text-destructive">Obrigatório (mín. 2 caracteres)</p>}
      </div>

      <div className="space-y-1.5">
        <Label>Descrição</Label>
        <Textarea placeholder="Descrição do plano (opcional)" rows={2} {...register('descricao')} />
      </div>

      <div className="space-y-1.5">
        <Label>Módulos incluídos</Label>
        <p className="text-xs text-muted-foreground">
          Toda empresa com assinatura ativa deste plano tem esses módulos liberados de verdade (DAS/Caixa Postal,
          Contratos, Protocolos etc) -- marcar/desmarcar aqui afeta o acesso real na hora.
        </p>
        <Controller
          control={control}
          name="modulos"
          render={({ field }) => (
            <div className="grid grid-cols-2 gap-2 rounded-md border p-3">
              {MODULOS_DISPONIVEIS.map((m) => (
                <label key={m.valor} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={field.value?.includes(m.valor)}
                    onCheckedChange={(marcado) => {
                      const atual = field.value ?? [];
                      field.onChange(marcado ? [...atual, m.valor] : atual.filter((v) => v !== m.valor));
                    }}
                  />
                  {m.rotulo}
                </label>
              ))}
            </div>
          )}
        />
      </div>

      <div className="space-y-1.5">
        <Label>Permissões incluídas</Label>
        <p className="text-xs text-muted-foreground">
          Todo OPERADOR_EMPRESA criado enquanto a empresa está neste plano já nasce com essas permissões concedidas --
          só na criação, nunca retroativo pra quem já existe. Não afeta operador do escritório nem admin de plataforma.
        </p>
        <Controller
          control={control}
          name="permissoesPadrao"
          render={({ field }) => (
            <div className="max-h-64 space-y-3 overflow-y-auto rounded-md border p-3">
              {Object.keys(permissoesPorRecurso).length === 0 ? (
                <p className="text-xs text-muted-foreground">Carregando catálogo...</p>
              ) : (
                Object.entries(permissoesPorRecurso).map(([recurso, permissoes]) => (
                  <div key={recurso} className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{recurso}</p>
                    <div className="grid grid-cols-2 gap-1">
                      {permissoes.map((p) => (
                        <label key={p.id} className="flex items-center gap-2 text-sm">
                          <Checkbox
                            checked={field.value?.includes(p.chave)}
                            onCheckedChange={(marcado) => {
                              const atual = field.value ?? [];
                              field.onChange(marcado ? [...atual, p.chave] : atual.filter((v) => v !== p.chave));
                            }}
                          />
                          {p.acao}
                        </label>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        />
      </div>

      <div className="flex items-center gap-2">
        <Controller
          control={control}
          name="gratuito"
          render={({ field }) => (
            <Checkbox checked={field.value} onCheckedChange={(marcado) => field.onChange(Boolean(marcado))} id="plano-gratuito" />
          )}
        />
        <Label htmlFor="plano-gratuito" className="cursor-pointer font-normal">
          Plano grátis
        </Label>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {!gratuito && (
          <div className="space-y-1.5">
            <Label>Preço (R$) *</Label>
            <Input type="number" step="0.01" min="0.01" {...register('preco', { required: !gratuito, valueAsNumber: true, min: 0.01 })} />
            {errors.preco && <p className="text-xs text-destructive">Informe um valor válido</p>}
          </div>
        )}
        <div className="space-y-1.5">
          <Label>Periodicidade *</Label>
          <Controller
            control={control}
            name="periodicidade"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="mensal">Mensal</SelectItem>
                  <SelectItem value="anual">Anual</SelectItem>
                </SelectContent>
              </Select>
            )}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Data de validade</Label>
        <Input type="date" {...register('dataValidade')} />
        <p className="text-xs text-muted-foreground">Vazio = sem expiração. Só bloqueia novas assinaturas.</p>
      </div>

      {erroGeral && <p className="text-sm text-destructive">{erroGeral}</p>}

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {isEditing ? 'Salvar alterações' : 'Criar plano'}
      </Button>
    </form>
  );
}

interface DadosNovaConsultaIncluida {
  idSistema: string;
  quantidadePorPeriodo: number;
  periodo: 'semanal' | 'mensal' | 'trimestral' | 'semestral' | 'anual';
  diasDoMes: number[];
  mesDoPeriodo: number;
}

const ROTULOS_PERIODO: Record<DadosNovaConsultaIncluida['periodo'], string> = {
  semanal: 'semana',
  mensal: 'mês',
  trimestral: 'trimestre',
  semestral: 'semestre',
  anual: 'ano',
};

/** Quantos meses tem cada ciclo -- define a faixa válida de mesDoPeriodo (null = não se aplica). */
const MESES_POR_CICLO: Record<DadosNovaConsultaIncluida['periodo'], number | null> = {
  semanal: null,
  mensal: null,
  trimestral: 3,
  semestral: 6,
  anual: 12,
};

const NOMES_MES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

/** Rótulo amigável pro "mês N do ciclo" -- trimestral/semestral mostra posição relativa, anual mostra o mês do ano direto. */
function rotuloMesDoPeriodo(periodo: DadosNovaConsultaIncluida['periodo'], posicao: number): string {
  if (periodo === 'anual') return NOMES_MES[posicao - 1] ?? String(posicao);
  return `${posicao}º mês do ${ROTULOS_PERIODO[periodo]}`;
}

/**
 * Cota de consultas SERPRO incluída "de graça" no plano, por id_sistema (ex: 1x PGDASD/mês)
 * -- dentro dela o sync não debita do pool de créditos (ver VerificarCotaIncluidaUseCase no
 * backend). Só existe pra plano já salvo (precisa de planoId).
 */
function SecaoConsultasIncluidas({ planoId }: { planoId: string }) {
  const [itens, setItens] = useState<any[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [removendo, setRemovendo] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    control,
    reset,
    watch,
    setValue,
    formState: { isSubmitting, errors },
  } = useForm<DadosNovaConsultaIncluida>({
    defaultValues: { idSistema: '', quantidadePorPeriodo: 1, periodo: 'mensal', diasDoMes: [1], mesDoPeriodo: 1 },
  });
  const periodoEscolhido = watch('periodo');
  const quantidadeEscolhida = watch('quantidadePorPeriodo');
  const diasDoMesAtuais = watch('diasDoMes');
  const mesesPorCicloEscolhido = MESES_POR_CICLO[periodoEscolhido];

  // Mantém diasDoMes do mesmo tamanho de quantidadePorPeriodo -- um dia por unidade de
  // cota, nunca mais nem menos (backend exige cardinalidade igual).
  useEffect(() => {
    const quantidade = Math.max(1, Number(quantidadeEscolhida) || 1);
    const atuais = diasDoMesAtuais ?? [];
    if (atuais.length === quantidade) return;
    const ajustado = Array.from({ length: quantidade }, (_, i) => atuais[i] ?? 1);
    setValue('diasDoMes', ajustado);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quantidadeEscolhida]);

  function carregar() {
    setCarregando(true);
    listarConsultasIncluidas(planoId)
      .then(setItens)
      .catch((e) => showError(e.message))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, [planoId]);

  async function aoSalvar(dados: DadosNovaConsultaIncluida) {
    const diasDoMes = (dados.diasDoMes ?? []).map(Number);
    if (dados.periodo !== 'semanal' && new Set(diasDoMes).size !== diasDoMes.length) {
      showError('Os dias não podem se repetir -- escolha um dia diferente por unidade de quantidade.');
      return;
    }
    try {
      const mesesPorCiclo = MESES_POR_CICLO[dados.periodo];
      await definirConsultaIncluida(
        planoId,
        dados.idSistema.trim().toUpperCase(),
        Number(dados.quantidadePorPeriodo),
        dados.periodo,
        dados.periodo === 'semanal' ? undefined : diasDoMes,
        mesesPorCiclo ? Number(dados.mesDoPeriodo) : undefined,
      );
      showSuccess('Cota incluída salva com sucesso.');
      reset({ idSistema: '', quantidadePorPeriodo: 1, periodo: 'mensal', diasDoMes: [1], mesDoPeriodo: 1 });
      carregar();
    } catch (e: any) {
      showError(e.message ?? 'Não foi possível salvar a cota incluída');
    }
  }

  async function aoRemover(idSistema: string) {
    if (!window.confirm(`Remover a cota incluída de "${idSistema}" deste plano?`)) return;
    setRemovendo(idSistema);
    try {
      await removerConsultaIncluida(planoId, idSistema);
      carregar();
    } catch (e: any) {
      showError(e.message);
    } finally {
      setRemovendo(null);
    }
  }

  return (
    <div className="space-y-3 border-t pt-4">
      <div>
        <Label className="text-sm font-medium">Consultas incluídas no plano</Label>
        <p className="text-xs text-muted-foreground">
          Quantas consultas de cada sistema do SERPRO (ex: PGDASD) o cliente usa sem gastar crédito, a cada período
          -- além disso, consome crédito normalmente.
        </p>
      </div>

      <form onSubmit={handleSubmit(aoSalvar)} className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label className="text-xs">id_sistema</Label>
            <Controller
              control={control}
              name="idSistema"
              rules={{ required: true }}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {SISTEMAS_SERPRO.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.idSistema && <p className="text-xs text-destructive">Obrigatório</p>}
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Quantidade</Label>
            <Input
              type="number"
              step="1"
              min="1"
              {...register('quantidadePorPeriodo', { required: true, valueAsNumber: true, min: 1 })}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Período</Label>
            <Controller
              control={control}
              name="periodo"
              rules={{ required: true }}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="semanal">Semanal</SelectItem>
                    <SelectItem value="mensal">Mensal</SelectItem>
                    <SelectItem value="trimestral">Trimestral</SelectItem>
                    <SelectItem value="semestral">Semestral</SelectItem>
                    <SelectItem value="anual">Anual</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>

        {periodoEscolhido !== 'semanal' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-3">
              <Label className="text-xs">
                {quantidadeEscolhida > 1 ? `Dias do mês (1 por unidade de quantidade, sem repetir)` : 'Dia do mês'}
              </Label>
              <div className="flex flex-wrap gap-2">
                {Array.from({ length: Math.max(1, Number(quantidadeEscolhida) || 1) }, (_, i) => i).map((i) => (
                  <Input
                    key={i}
                    type="number"
                    step="1"
                    min="1"
                    max="31"
                    className="w-24"
                    {...register(`diasDoMes.${i}` as const, { required: true, valueAsNumber: true, min: 1, max: 31 })}
                  />
                ))}
              </div>
              {errors.diasDoMes && <p className="text-xs text-destructive">Cada dia precisa estar entre 1 e 31, sem repetir</p>}
            </div>
            {mesesPorCicloEscolhido && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs">
                  {periodoEscolhido === 'anual' ? 'Mês do ano' : `Mês do ${ROTULOS_PERIODO[periodoEscolhido]}`}
                </Label>
                <Controller
                  control={control}
                  name="mesDoPeriodo"
                  rules={{ required: true, min: 1, max: mesesPorCicloEscolhido }}
                  render={({ field }) => (
                    <Select value={String(field.value)} onValueChange={(v) => field.onChange(Number(v))}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: mesesPorCicloEscolhido }, (_, i) => i + 1).map((posicao) => (
                          <SelectItem key={posicao} value={String(posicao)}>
                            {rotuloMesDoPeriodo(periodoEscolhido, posicao)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                {errors.mesDoPeriodo && <p className="text-xs text-destructive">Obrigatório</p>}
              </div>
            )}
          </div>
        )}

        <Button type="submit" size="sm" disabled={isSubmitting} className="w-full sm:w-auto">
          {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Salvar
        </Button>
      </form>

      {carregando ? (
        <div className="flex justify-center py-4">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        </div>
      ) : itens.length === 0 ? (
        <p className="text-xs text-muted-foreground">Nenhuma cota incluída configurada ainda.</p>
      ) : (
        <ul className="space-y-1">
          {itens.map((item) => (
            <li key={item.idSistema} className="flex items-center justify-between rounded-md border px-3 py-1.5 text-sm">
              <span>
                <span className="font-mono">{item.idSistema}</span> -- {item.quantidadePorPeriodo}x por {ROTULOS_PERIODO[item.periodo as DadosNovaConsultaIncluida['periodo']] ?? item.periodo}
                {item.diasDoMes?.length > 0 && (
                  <>
                    {' '}-- dia{item.diasDoMes.length > 1 ? 's' : ''} {item.diasDoMes.join(', ')}
                    {item.mesDoPeriodo && ` (${rotuloMesDoPeriodo(item.periodo, item.mesDoPeriodo)})`}
                  </>
                )}
              </span>
              <Button
                size="sm"
                variant="ghost"
                className="h-7 w-7 p-0"
                onClick={() => aoRemover(item.idSistema)}
                disabled={removendo === item.idSistema}
              >
                {removendo === item.idSistema ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function AdminPlanos() {
  const [planos, setPlanos] = useState<any[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [dialogAberto, setDialogAberto] = useState(false);
  const [planoParaEditar, setPlanoParaEditar] = useState<any | null>(null);
  const [processando, setProcessando] = useState<string | null>(null);
  const [contadorIdPlataforma, setContadorIdPlataforma] = useState<string | null>(null);
  const [planosRevenda, setPlanosRevenda] = useState<any[]>([]);
  const [planoParaVenderDireto, setPlanoParaVenderDireto] = useState<any | null>(null);

  function carregar() {
    setCarregando(true);
    listarPlanos()
      .then(setPlanos)
      .catch((e) => showError(e.message))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, []);

  useEffect(() => {
    obterEmpresaInterna()
      .then((empresa) => setContadorIdPlataforma(empresa.contadorId))
      .catch(() => setContadorIdPlataforma(null));
  }, []);

  function carregarPlanosRevenda() {
    if (!contadorIdPlataforma) return;
    listarPlanosRevendaCreditos(contadorIdPlataforma)
      .then(setPlanosRevenda)
      .catch(() => setPlanosRevenda([]));
  }
  useEffect(carregarPlanosRevenda, [contadorIdPlataforma]);

  const planoRevendaPorPlano = (planoId: string) => planosRevenda.find((pr) => pr.planoId === planoId && pr.ativo) ?? null;

  async function alternarAtivo(plano: any) {
    setProcessando(plano.id);
    try {
      await atualizarPlano(plano.id, { ativo: !plano.ativo });
      showSuccess(plano.ativo ? 'Plano desativado.' : 'Plano reativado.');
      carregar();
    } catch (e: any) {
      showError(e.message);
    } finally {
      setProcessando(null);
    }
  }

  return (
    <LayoutPrincipal>
      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="flex items-center text-2xl font-bold md:text-3xl">
          <CreditCard className="mr-2 h-6 w-6" /> Planos de Créditos SERPRO
        </h1>
        <Button
          onClick={() => {
            setPlanoParaEditar(null);
            setDialogAberto(true);
          }}
        >
          <PlusCircle className="mr-2 h-4 w-4" /> Novo plano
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
                    <TableHead>Módulos</TableHead>
                    <TableHead className="text-right">Preço</TableHead>
                    <TableHead>Validade</TableHead>
                    <TableHead className="w-[90px]">Status</TableHead>
                    <TableHead className="text-right">Venda direta (plataforma)</TableHead>
                    <TableHead className="w-[140px] text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {planos.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                        Nenhum plano cadastrado.
                      </TableCell>
                    </TableRow>
                  ) : (
                    planos.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="font-medium">{p.nome}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {p.modulos?.length > 0 ? p.modulos.join(', ') : '—'}
                        </TableCell>
                        <TableCell className="text-right">
                          {p.gratuito ? (
                            <Badge variant="secondary">Grátis</Badge>
                          ) : (
                            <>
                              {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(p.preco)}/{p.periodicidade === 'mensal' ? 'mês' : 'ano'}
                            </>
                          )}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {p.dataValidade ? new Date(`${p.dataValidade}T00:00:00`).toLocaleDateString('pt-BR') : '—'}
                        </TableCell>
                        <TableCell>
                          <Badge variant={p.ativo ? 'success' : 'secondary'}>{p.ativo ? 'Ativo' : 'Inativo'}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button size="sm" variant="ghost" onClick={() => setPlanoParaVenderDireto(p)} disabled={!contadorIdPlataforma}>
                            {planoRevendaPorPlano(p.id)
                              ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(planoRevendaPorPlano(p.id).valorVenda)
                              : 'Configurar'}
                          </Button>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setPlanoParaEditar(p);
                                setDialogAberto(true);
                              }}
                            >
                              Editar
                            </Button>
                            <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => alternarAtivo(p)} disabled={processando === p.id}>
                              {processando === p.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : p.ativo ? <PowerOff className="h-3.5 w-3.5" /> : <Power className="h-3.5 w-3.5" />}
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
            <DialogTitle>{planoParaEditar ? 'Editar plano' : 'Novo plano'}</DialogTitle>
          </DialogHeader>
          <FormPlano
            planoInicial={planoParaEditar}
            onSaveComplete={() => {
              setDialogAberto(false);
              carregar();
            }}
          />
          {planoParaEditar && <SecaoConsultasIncluidas planoId={planoParaEditar.id} />}
        </DialogContent>
      </Dialog>

      <DialogVendaDireta
        plano={planoParaVenderDireto}
        contadorId={contadorIdPlataforma}
        planoRevenda={planoParaVenderDireto ? planoRevendaPorPlano(planoParaVenderDireto.id) : null}
        aberto={!!planoParaVenderDireto}
        onFechar={() => setPlanoParaVenderDireto(null)}
        onSalvo={() => {
          setPlanoParaVenderDireto(null);
          carregarPlanosRevenda();
        }}
      />
    </LayoutPrincipal>
  );
}
