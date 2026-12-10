import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { FileSearch, Loader2, Search } from 'lucide-react';
import LayoutPrincipal from '../../components/layout/LayoutPrincipal';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { listarCustosConsultasSerpro, listarRelatorioConsultasSerpro } from '../../servicos/custosConsultasSerpro';
import { showError } from '../../utils/toast';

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

/** Tabela de preços por serviço SERPRO -- só leitura aqui, edição continua em Configurações. */
function AbaTabelaPrecos() {
  const [custos, setCustos] = useState<any[]>([]);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    listarCustosConsultasSerpro()
      .then(setCustos)
      .catch((e: any) => showError(e.message))
      .finally(() => setCarregando(false));
  }, []);

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-base">Tabela de preços por serviço SERPRO</CardTitle>
        <CardDescription>
          Custo real (R$) que a Jota paga e o preço de venda ao cliente, por serviço -- edição fica em Configurações → Custos SERPRO.
        </CardDescription>
      </CardHeader>
      <CardContent>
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
                </TableRow>
              </TableHeader>
              <TableBody>
                {custos.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="h-16 text-center text-muted-foreground">
                      Nenhum custo configurado ainda.
                    </TableCell>
                  </TableRow>
                ) : (
                  custos.map((c) => (
                    <TableRow key={c.idSistema}>
                      <TableCell className="font-mono text-sm">{c.idSistema}</TableCell>
                      <TableCell className="text-right">{formatarMoeda(c.custoReais)}</TableCell>
                      <TableCell className="text-right">{c.precoVendaReais === null || c.precoVendaReais === undefined ? '—' : formatarMoeda(c.precoVendaReais)}</TableCell>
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
            Tabela de Preços
          </TabsTrigger>
          <TabsTrigger value="custo" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
            Custo
          </TabsTrigger>
        </TabsList>

        <TabsContent value="precos" className="mt-4">
          <AbaTabelaPrecos />
        </TabsContent>

        <TabsContent value="custo" className="mt-4">
          <AbaCustoConsultasSerpro />
        </TabsContent>
      </Tabs>
    </LayoutPrincipal>
  );
}
