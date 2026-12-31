import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Copy, FileSignature, Layers, ListTree, Loader2, PlusCircle, Settings2 } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import { listarContratos, obterCatalogoTags } from '../servicos/contratos';
import { showError, showSuccess } from '../utils/toast';

const fmt = (v: number | null) => (v == null ? '—' : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v));

// Mirror de TAGS_SISTEMA (backend contratos/dominio/contrato.ts) -- resolvidas
// automaticamente, nunca preenchidas manualmente pelo usuário no formulário.
const TAGS_SISTEMA = [
  'CLIENTE_NOME', 'CLIENTE_RAZAO_SOCIAL', 'CLIENTE_DOCUMENTO', 'CLIENTE_EMAIL', 'CLIENTE_TELEFONE', 'CLIENTE_ENDERECO',
  'CLIENTE_NUMERO', 'CLIENTE_COMPLEMENTO', 'CLIENTE_BAIRRO', 'CLIENTE_CIDADE', 'CLIENTE_ESTADO', 'CLIENTE_CEP',
  'CLIENTE_SOCIO_NOME', 'CLIENTE_SOCIO_DOCUMENTO',
  'EMPRESA_RAZAO_SOCIAL', 'EMPRESA_NOME_FANTASIA', 'EMPRESA_CNPJ', 'EMPRESA_ENDERECO', 'EMPRESA_NUMERO',
  'EMPRESA_COMPLEMENTO', 'EMPRESA_BAIRRO', 'EMPRESA_CIDADE', 'EMPRESA_ESTADO', 'EMPRESA_CEP',
  'VALOR_TOTAL', 'QUANTIDADE_PARCELAS', 'VALOR_PARCELA', 'PRIMEIRO_VENCIMENTO', 'DATA_HOJE',
];

const STATUS_BADGE: Record<string, { label: string; variant: any }> = {
  rascunho: { label: 'Rascunho', variant: 'secondary' },
  pendente_assinatura: { label: 'Aguardando assinatura', variant: 'warning' },
  ativo: { label: 'Ativo', variant: 'success' },
  cancelado: { label: 'Cancelado', variant: 'destructive' },
  concluido: { label: 'Concluído', variant: 'outline' },
  bloqueado: { label: 'Bloqueado', variant: 'destructive' },
};

function TabelaContratos({ contratos, aoAbrir }: { contratos: any[]; aoAbrir: (id: string) => void }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Título</TableHead>
          <TableHead>Cliente</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Valor</TableHead>
          <TableHead className="w-[140px]">Criado em</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {contratos.length === 0 ? (
          <TableRow>
            <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
              Nenhum contrato aqui.
            </TableCell>
          </TableRow>
        ) : (
          contratos.map((c) => {
            const badge = STATUS_BADGE[c.status] ?? { label: c.status, variant: 'secondary' };
            return (
              <TableRow key={c.id} className="cursor-pointer" onClick={() => aoAbrir(c.id)}>
                <TableCell className="font-medium">{c.titulo}</TableCell>
                <TableCell className="text-muted-foreground">{c.clienteNome ?? c.empresaContraparteNome ?? '—'}</TableCell>
                <TableCell>
                  <Badge variant={badge.variant}>{badge.label}</Badge>
                </TableCell>
                <TableCell className="text-right">{fmt(c.valorTotal)}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{new Date(c.criadoEm).toLocaleDateString('pt-BR')}</TableCell>
              </TableRow>
            );
          })
        )}
      </TableBody>
    </Table>
  );
}

export default function Contratos() {
  const { empresaId } = useEmpresaAtiva();
  const navigate = useNavigate();
  const [contratos, setContratos] = useState<any[]>([]);
  const [carregando, setCarregando] = useState(false);

  function carregar() {
    if (!empresaId) return;
    setCarregando(true);
    listarContratos(empresaId)
      .then(setContratos)
      .catch((e) => showError(e.message))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, [empresaId]);

  async function copiarListaDeTags() {
    let tagsCustomizadas: any[] = [];
    try {
      tagsCustomizadas = await obterCatalogoTags(empresaId!);
    } catch {
      tagsCustomizadas = [];
    }
    const linhas = [
      ...TAGS_SISTEMA.map((tag) => `{{${tag}}}`),
      ...tagsCustomizadas.map((t) => (t.descricao ? `{{${t.nome}}} — ${t.descricao}` : `{{${t.nome}}}`)),
    ];
    try {
      await navigator.clipboard.writeText(linhas.join('\n'));
      showSuccess('Lista de tags copiada.');
    } catch {
      showError('Não foi possível copiar -- seu navegador bloqueou o acesso à área de transferência.');
    }
  }

  if (!empresaId) return null;

  const ativos = contratos.filter((c) => c.status === 'ativo');
  const pendentes = contratos.filter((c) => c.status === 'rascunho' || c.status === 'pendente_assinatura');
  const inativos = contratos.filter((c) => ['cancelado', 'concluido', 'bloqueado'].includes(c.status));

  return (
    <LayoutPrincipal>
      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="flex items-center text-2xl font-bold md:text-3xl">
          <FileSignature className="mr-2 h-6 w-6" /> Contratos
        </h1>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <Button variant="outline" asChild className="w-full sm:w-auto">
            <Link to="/contratos/configuracao">
              <Settings2 className="mr-2 h-4 w-4" /> Configuração
            </Link>
          </Button>
          <Button variant="outline" asChild className="w-full sm:w-auto">
            <Link to="/contratos/modelos">
              <ListTree className="mr-2 h-4 w-4" /> Modelos
            </Link>
          </Button>
          <Button variant="outline" asChild className="w-full sm:w-auto">
            <Link to="/contratos/blocos">
              <Layers className="mr-2 h-4 w-4" /> Blocos
            </Link>
          </Button>
          <Button variant="outline" className="w-full sm:w-auto" onClick={copiarListaDeTags}>
            <Copy className="mr-2 h-4 w-4" /> Copiar tags
          </Button>
          <Button asChild className="w-full sm:w-auto">
            <Link to="/contratos/novo">
              <PlusCircle className="mr-2 h-4 w-4" /> Novo contrato
            </Link>
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-4">
          {carregando ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <Tabs defaultValue="ativos">
              <TabsList className="mb-4 flex h-auto w-full flex-col items-center gap-1.5 sm:flex-row sm:flex-wrap sm:justify-start">
                <TabsTrigger value="ativos" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
                  Ativos ({ativos.length})
                </TabsTrigger>
                <TabsTrigger value="pendentes" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
                  Pendentes ({pendentes.length})
                </TabsTrigger>
                <TabsTrigger value="inativos" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
                  Inativos ({inativos.length})
                </TabsTrigger>
              </TabsList>
              <TabsContent value="ativos">
                <TabelaContratos contratos={ativos} aoAbrir={(id) => navigate(`/contratos/${id}`)} />
              </TabsContent>
              <TabsContent value="pendentes">
                <TabelaContratos contratos={pendentes} aoAbrir={(id) => navigate(`/contratos/${id}`)} />
              </TabsContent>
              <TabsContent value="inativos">
                <TabelaContratos contratos={inativos} aoAbrir={(id) => navigate(`/contratos/${id}`)} />
              </TabsContent>
            </Tabs>
          )}
        </CardContent>
      </Card>
    </LayoutPrincipal>
  );
}
