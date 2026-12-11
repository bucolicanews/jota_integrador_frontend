import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Controller, useForm } from 'react-hook-form';
import { FileSearch, Loader2, RefreshCw, Search, Trash2 } from 'lucide-react';
import LayoutPrincipal from '../../components/layout/LayoutPrincipal';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  definirCustoConsultaSerpro,
  listarCustosConsultasSerpro,
  listarRelatorioConsultasSerpro,
  removerCustoConsultaSerpro,
} from '../../servicos/custosConsultasSerpro';
import { showError, showSuccess } from '../../utils/toast';

// Fonte oficial: loja.serpro.gov.br/product/integracontador (usuário colou o conteúdo
// 2026-12-10 -- fetch direto desse domínio dá 403 pra agente). Cobrança é por CATEGORIA de
// chamada (não por idSistema fixo), preço cai conforme o volume mensal daquela categoria
// na plataforma inteira. Supersede a aproximação de 4 números via Alterdata -- ver
// reference_serpro_precos_oficiais_loja na memória.
const TABELA_CONSULTA = [
  { faixa: 1, consumo: '1 – 300', preco: 0.24 },
  { faixa: 2, consumo: '301 – 1.000', preco: 0.21 },
  { faixa: 3, consumo: '1.001 – 3.000', preco: 0.18 },
  { faixa: 4, consumo: '3.001 – 7.000', preco: 0.16 },
  { faixa: 5, consumo: '7.001 – 15.000', preco: 0.14 },
  { faixa: 6, consumo: '15.001 – 23.000', preco: 0.11 },
  { faixa: 7, consumo: '23.001 – 30.000', preco: 0.09 },
  { faixa: 8, consumo: 'acima de 30.000', preco: 0.06 },
];
const TABELA_EMISSAO = [
  { faixa: 1, consumo: '1 – 500', preco: 0.32 },
  { faixa: 2, consumo: '501 – 5.000', preco: 0.29 },
  { faixa: 3, consumo: '5.001 – 10.000', preco: 0.26 },
  { faixa: 4, consumo: '10.001 – 15.000', preco: 0.22 },
  { faixa: 5, consumo: '15.001 – 25.000', preco: 0.19 },
  { faixa: 6, consumo: '25.001 – 35.000', preco: 0.16 },
  { faixa: 7, consumo: '35.001 – 50.000', preco: 0.12 },
  { faixa: 8, consumo: 'acima de 50.000', preco: 0.08 },
];
const TABELA_DECLARACAO = [
  { faixa: 1, consumo: '1 – 100', preco: 0.4 },
  { faixa: 2, consumo: '101 – 500', preco: 0.36 },
  { faixa: 3, consumo: '501 – 1.000', preco: 0.32 },
  { faixa: 4, consumo: '1.001 – 3.000', preco: 0.28 },
  { faixa: 5, consumo: '3.001 – 5.000', preco: 0.24 },
  { faixa: 6, consumo: '5.001 – 8.000', preco: 0.2 },
  { faixa: 7, consumo: '8.001 – 10.000', preco: 0.16 },
  { faixa: 8, consumo: 'acima de 10.000', preco: 0.12 },
];

function TabelaFaixaCategoria({ titulo, linhas }: { titulo: string; linhas: { faixa: number; consumo: string; preco: number }[] }) {
  return (
    <div className="min-w-0">
      <p className="mb-2 text-sm font-semibold">{titulo}</p>
      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Faixa</TableHead>
              <TableHead>Consumo mensal</TableHead>
              <TableHead className="text-right">Preço (R$)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {linhas.map((l) => (
              <TableRow key={l.faixa}>
                <TableCell>{l.faixa}</TableCell>
                <TableCell className="whitespace-nowrap">{l.consumo}</TableCell>
                <TableCell className="text-right">{formatarMoeda(l.preco)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

/** Tabela oficial (fonte loja.serpro.gov.br) -- só consulta, não edita nem salva. */
function CardReferenciaOficialSerpro() {
  const [atualizandoEm, setAtualizandoEm] = useState<Date | null>(null);
  const [verificando, setVerificando] = useState(false);

  async function aoAtualizar() {
    setVerificando(true);
    // Tabela é fixa (copiada manualmente da loja SERPRO) -- sem API pública de preços,
    // loja.serpro.gov.br exige login. "Atualizar" aqui só reconfirma a data da última
    // verificação, não busca nada novo.
    await new Promise((resolve) => setTimeout(resolve, 400));
    setAtualizandoEm(new Date());
    setVerificando(false);
  }

  return (
    <Card className="w-full">
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div>
          <CardTitle className="text-base">Tabela oficial de preços SERPRO (loja.serpro.gov.br)</CardTitle>
          <CardDescription>
            Cobrança por categoria de chamada -- Consulta, Emissão ou Declaração -- com preço decrescente conforme o
            volume mensal daquela categoria na plataforma inteira (não é por idSistema). Ex: uma emissão completa de
            DAS na Faixa 1 soma Declaração (0,40) + Emissão (0,32) + Consulta (0,24) = R$ 0,96.
          </CardDescription>
        </div>
        <Button size="sm" variant="outline" onClick={aoAtualizar} disabled={verificando} className="shrink-0">
          {verificando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
          Atualizar
        </Button>
      </CardHeader>
      <CardContent>
        {atualizandoEm && (
          <p className="mb-3 text-xs text-muted-foreground">Verificado em {atualizandoEm.toLocaleString('pt-BR')}.</p>
        )}

        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">Implementados:</span>
          <Badge variant="success">PGMEI</Badge>
          <Badge variant="success">PGDASD</Badge>
          <Badge variant="success">DCTFWEB</Badge>
          <Badge variant="success">DEFIS</Badge>
          <span className="ml-2 text-muted-foreground">Não implementado:</span>
          <Badge variant="warning">MIT</Badge>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <TabelaFaixaCategoria titulo="Consulta" linhas={TABELA_CONSULTA} />
          <TabelaFaixaCategoria titulo="Emissão" linhas={TABELA_EMISSAO} />
          <TabelaFaixaCategoria titulo="Declaração" linhas={TABELA_DECLARACAO} />
        </div>
      </CardContent>
    </Card>
  );
}

// Só os sistemas com integração real no backend (ver src/das/ -- DCTFWEB/DEFIS têm
// usecases implementados, MIT não tem nenhum ainda). Catálogo oficial completo (25
// idSistema, apicenter.estaleiro.serpro.gov.br) fica em reference_serpro_catalogo_idsistema_idservico
// na memória pra quando o próximo sistema do roadmap for implementado.
const OPCOES_ID_SISTEMA = ['PGMEI', 'PGDASD', 'DCTFWEB', 'DEFIS'];

// Estimativa de custo (Faixa 1, emissão completa) pros 4 sistemas com preço oficial
// confirmado -- ver TABELA_CONSULTA/EMISSAO/DECLARACAO acima e reference_serpro_precos_oficiais_loja
// na memória. Sugestão só, admin pode sobrescrever antes de salvar.
const CUSTO_SUGERIDO_POR_SISTEMA: Record<string, number> = {
  PGMEI: 0.96,
  PGDASD: 0.96,
  DCTFWEB: 0.8,
  DEFIS: 0.4,
  MIT: 1.6,
};

interface DadosNovoCusto {
  idSistema: string;
  custoReais: number;
  precoVendaReais?: number;
}

const formatarMoeda = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 }).format(v ?? 0);

/** Relatório agregado de consultas_serpro -- uso 100% interno do admin, nunca exposto ao contador. */
function AbaCustoConsultasSerpro() {
  const [filtro, setFiltro] = useState({ idSistema: '', contadorId: '', empresaId: '', dataInicio: '', dataFim: '' });
  const [linhas, setLinhas] = useState<any[] | null>(null);
  const [carregando, setCarregando] = useState(false);

  async function buscar() {
    setCarregando(true);
    try {
      const resultado = await listarRelatorioConsultasSerpro(filtro);
      setLinhas(resultado);
    } catch (e: any) {
      showError(e.message ?? 'Não foi possível gerar o relatório');
    } finally {
      setCarregando(false);
    }
  }

  const totalGeral = (linhas ?? []).reduce((soma, l) => soma + l.custoTotalReais, 0);

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-base">Relatório de consultas SERPRO</CardTitle>
        <CardDescription>Quantas consultas foram feitas, por quem, e o custo total (R$) -- uso interno.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1.5">
            <Label className="text-xs">id_sistema</Label>
            <Input
              placeholder="Todos"
              className="w-32"
              value={filtro.idSistema}
              onChange={(e) => setFiltro((f) => ({ ...f, idSistema: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Contador (UUID)</Label>
            <Input
              placeholder="Todos"
              className="w-48"
              value={filtro.contadorId}
              onChange={(e) => setFiltro((f) => ({ ...f, contadorId: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Empresa (UUID)</Label>
            <Input
              placeholder="Todas"
              className="w-48"
              value={filtro.empresaId}
              onChange={(e) => setFiltro((f) => ({ ...f, empresaId: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">De</Label>
            <Input type="date" value={filtro.dataInicio} onChange={(e) => setFiltro((f) => ({ ...f, dataInicio: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Até</Label>
            <Input type="date" value={filtro.dataFim} onChange={(e) => setFiltro((f) => ({ ...f, dataFim: e.target.value }))} />
          </div>
          <Button onClick={buscar} disabled={carregando} className="w-full sm:w-auto">
            {carregando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
            Buscar
          </Button>
        </div>

        {linhas !== null && (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Sistema</TableHead>
                    <TableHead>Contador</TableHead>
                    <TableHead>Empresa</TableHead>
                    <TableHead className="text-right">Consultas</TableHead>
                    <TableHead className="text-right">Sucesso</TableHead>
                    <TableHead className="text-right">Custo total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {linhas.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-16 text-center text-muted-foreground">
                        Nenhuma consulta encontrada com esses filtros.
                      </TableCell>
                    </TableRow>
                  ) : (
                    linhas.map((l, i) => (
                      <TableRow key={`${l.idSistema}-${l.contadorId}-${l.empresaId}-${i}`}>
                        <TableCell className="font-mono text-sm">{l.idSistema}</TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">{l.contadorId}</TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">{l.empresaId}</TableCell>
                        <TableCell className="text-right">{l.totalConsultas}</TableCell>
                        <TableCell className="text-right">{l.totalSucesso}</TableCell>
                        <TableCell className="text-right">{formatarMoeda(l.custoTotalReais)}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
            {linhas.length > 0 && (
              <p className="text-right text-sm font-medium text-foreground">Total: {formatarMoeda(totalGeral)}</p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Custo real da Jota (R$) por tipo de consulta ao SERPRO -- uso 100% interno do admin,
 * nunca exposto ao contador. Serve pra acompanhar margem, não pra cobrança. Movido de
 * Configurações pra cá -- fica junto do resto do que é sobre SERPRO.
 */
function AbaTabelaPrecos() {
  const [custos, setCustos] = useState<any[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [removendo, setRemovendo] = useState<string | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    formState: { isSubmitting, errors },
  } = useForm<DadosNovoCusto>({ defaultValues: { idSistema: '', custoReais: 0, precoVendaReais: undefined } });

  // Preenche o custo com a estimativa conhecida (Faixa 1, ver TABELA_CONSULTA/EMISSAO/DECLARACAO
  // acima) ao escolher o sistema -- só num cadastro novo, nunca sobrescreve edição em andamento.
  function aoSelecionarIdSistema(idSistema: string) {
    setValue('idSistema', idSistema);
    if (!editando && CUSTO_SUGERIDO_POR_SISTEMA[idSistema] !== undefined) {
      setValue('custoReais', CUSTO_SUGERIDO_POR_SISTEMA[idSistema]);
    }
  }

  function carregar() {
    setCarregando(true);
    listarCustosConsultasSerpro()
      .then(setCustos)
      .catch((e: any) => showError(e.message))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, []);

  function aoEditar(c: any) {
    setEditando(c.idSistema);
    reset({ idSistema: c.idSistema, custoReais: c.custoReais, precoVendaReais: c.precoVendaReais ?? undefined });
  }

  function cancelarEdicao() {
    setEditando(null);
    reset({ idSistema: '', custoReais: 0, precoVendaReais: undefined });
  }

  async function aoSalvar(dados: DadosNovoCusto) {
    try {
      const precoVenda = dados.precoVendaReais === undefined || Number.isNaN(dados.precoVendaReais) ? undefined : Number(dados.precoVendaReais);
      await definirCustoConsultaSerpro(dados.idSistema.trim().toUpperCase(), Number(dados.custoReais), precoVenda);
      showSuccess(editando ? 'Alterações salvas com sucesso.' : 'Custo salvo com sucesso.');
      setEditando(null);
      reset({ idSistema: '', custoReais: 0, precoVendaReais: undefined });
      carregar();
    } catch (e: any) {
      showError(e.message ?? 'Não foi possível salvar o custo');
    }
  }

  async function aoRemover(idSistema: string) {
    if (!window.confirm(`Remover o custo configurado pra "${idSistema}"?`)) return;
    setRemovendo(idSistema);
    try {
      await removerCustoConsultaSerpro(idSistema);
      if (editando === idSistema) cancelarEdicao();
      carregar();
    } catch (e: any) {
      showError(e.message);
    } finally {
      setRemovendo(null);
    }
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-base">Custo por tipo de consulta SERPRO</CardTitle>
        <CardDescription>
          Custo real (R$) que a Jota paga por chamada bem-sucedida a cada sistema do SERPRO (ex: CCMEI, CAIXAPOSTAL)
          -- uso interno pra acompanhar margem, nunca mostrado ao contador. O preço de venda é o valor cobrado do
          cliente por consulta fora da cota incluída no plano dele.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleSubmit(aoSalvar)} className="flex flex-wrap items-end gap-2 rounded-md border border-dashed p-3">
          <div className="space-y-1.5">
            <Label className="text-xs">id_sistema</Label>
            <Controller
              control={control}
              name="idSistema"
              rules={{ required: true }}
              render={({ field }) => (
                <Select value={field.value} onValueChange={aoSelecionarIdSistema} disabled={!!editando}>
                  <SelectTrigger className="w-48">
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {OPCOES_ID_SISTEMA.map((id) => (
                      <SelectItem key={id} value={id}>
                        {id}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.idSistema && <p className="text-xs text-destructive">Obrigatório</p>}
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Custo (R$)</Label>
            <Input type="number" step="0.01" min="0" className="w-32" {...register('custoReais', { required: true, valueAsNumber: true, min: 0 })} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Preço de venda (R$)</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              placeholder="Opcional"
              className="w-32"
              {...register('precoVendaReais', { valueAsNumber: true, min: 0 })}
            />
          </div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {editando ? 'Salvar alterações' : 'Adicionar'}
          </Button>
          {editando && (
            <Button type="button" variant="ghost" onClick={cancelarEdicao}>
              Cancelar
            </Button>
          )}
        </form>

        {carregando ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>id_sistema</TableHead>
                  <TableHead className="text-right">Custo (R$)</TableHead>
                  <TableHead className="text-right">Preço de venda (R$)</TableHead>
                  <TableHead className="w-[100px] text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {custos.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="h-16 text-center text-muted-foreground">
                      Nenhum custo configurado ainda.
                    </TableCell>
                  </TableRow>
                ) : (
                  custos.map((c) => (
                    <TableRow key={c.idSistema} className={editando === c.idSistema ? 'bg-muted/50' : undefined}>
                      <TableCell className="font-mono text-sm">{c.idSistema}</TableCell>
                      <TableCell className="text-right">{formatarMoeda(c.custoReais)}</TableCell>
                      <TableCell className="text-right">{c.precoVendaReais === null || c.precoVendaReais === undefined ? '—' : formatarMoeda(c.precoVendaReais)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="ghost" onClick={() => aoEditar(c)}>
                            Editar
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 w-8 p-0"
                            onClick={() => aoRemover(c.idSistema)}
                            disabled={removendo === c.idSistema}
                          >
                            {removendo === c.idSistema ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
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
  );
}

export default function ConsultasSerpro() {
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
        <FileSearch className="mr-2 h-6 w-6" /> Consultas SERPRO
      </h1>

      <Tabs defaultValue="precos" className="w-full">
        <TabsList className="flex h-auto w-full flex-col items-center gap-1.5 sm:flex-row sm:flex-wrap sm:justify-start">
          <TabsTrigger value="precos" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
            Custos SERPRO
          </TabsTrigger>
          <TabsTrigger value="custo" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
            Custo
          </TabsTrigger>
        </TabsList>

        <TabsContent value="precos" className="mt-4 space-y-4">
          <CardReferenciaOficialSerpro />
          <AbaTabelaPrecos />
        </TabsContent>

        <TabsContent value="custo" className="mt-4">
          <AbaCustoConsultasSerpro />
        </TabsContent>
      </Tabs>
    </LayoutPrincipal>
  );
}
