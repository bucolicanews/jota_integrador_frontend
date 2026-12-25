import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Loader2, ShieldCheck } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import { obterEmpresaInterna } from '../servicos/empresas';
import { obterPainelLicencas } from '../servicos/painelLicencas';
import { showError } from '../utils/toast';

const formatarData = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR');

const ROTA_ATIVAS = '/licencas/ativas';
const ROTA_ATRASADAS = '/licencas/atrasadas';
const ROTA_EM_ANDAMENTO = '/licencas/em-andamento';
const ROTA_CONCLUIDAS = '/licencas/concluidas';

function ResumoEmpresa({ empresa, aoNavegar }: { empresa: any; aoNavegar: (rota: string) => void }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Card className="cursor-pointer border-l-4 border-blue-500 transition-colors hover:bg-muted/50" onClick={() => aoNavegar(ROTA_ATIVAS)}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Ativas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{empresa.ativas}</div>
          </CardContent>
        </Card>
        <Card
          className={`cursor-pointer transition-colors hover:bg-muted/50 ${empresa.atrasadas > 0 ? 'border-l-4 border-red-500' : 'border-l-4 border-green-500'}`}
          onClick={() => aoNavegar(ROTA_ATRASADAS)}
        >
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Atrasadas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${empresa.atrasadas > 0 ? 'text-red-600' : 'text-green-600'}`}>{empresa.atrasadas}</div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer border-l-4 border-yellow-500 transition-colors hover:bg-muted/50" onClick={() => aoNavegar(ROTA_EM_ANDAMENTO)}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Em Andamento</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{empresa.emAndamento}</div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer border-l-4 border-green-500 transition-colors hover:bg-muted/50" onClick={() => aoNavegar(ROTA_CONCLUIDAS)}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Concluídas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{empresa.concluidas}</div>
          </CardContent>
        </Card>
      </div>
      {empresa.licencasAtrasadas.length > 0 && (
        <div className="space-y-1">
          {empresa.licencasAtrasadas.map((l: any) => (
            <div
              key={l.id}
              className="flex cursor-pointer items-center gap-2 rounded-md border border-red-200 bg-red-50 p-2 text-sm text-red-700 hover:bg-red-100"
              onClick={() => aoNavegar(ROTA_ATRASADAS)}
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span className="font-medium">{l.nome}</span>
              <span className="text-red-500">-- venceu em {formatarData(l.proximoVencimento)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function PainelLicencas() {
  const { empresaId: empresaSelecionada, ehContador, ehPlataforma, selecionarEmpresa } = useEmpresaAtiva();
  const [painel, setPainel] = useState<any | null>(null);
  const [carregando, setCarregando] = useState(true);
  const navegar = useNavigate();

  // /licencas lê a empresa do seletor do Header, igual qualquer tela contábil -- diferente
  // deste painel, que pra contador/plataforma ignora o seletor e sempre busca a própria
  // interna (ver comentário no carregar() abaixo). Por isso todo clique daqui, própria OU
  // carteira, garante o seletor apontando pra empresa certa antes de navegar.
  function irParaEmpresa(empresa: any, rota: string) {
    if (ehContador || ehPlataforma) {
      selecionarEmpresa({ id: empresa.empresaId, razaoSocial: empresa.razaoSocial, cnpj: empresa.cnpj });
    }
    navegar(rota);
  }

  useEffect(() => {
    // Contador/plataforma: SEMPRE a própria empresa (interna_contador/interna_plataforma),
    // nunca a empresa-cliente selecionada no Header -- a rota só aceita posse própria
    // (ver PainelLicencasController.exigirPosseIsolada), igual GerenciarQuadros etc.
    async function carregar() {
      setCarregando(true);
      try {
        const empresaId = ehContador || ehPlataforma ? (await obterEmpresaInterna()).id : empresaSelecionada;
        if (!empresaId) return;
        setPainel(await obterPainelLicencas(empresaId));
      } catch (e: any) {
        showError(e.message ?? 'Não foi possível carregar o painel de licenças');
      } finally {
        setCarregando(false);
      }
    }
    carregar();
  }, [empresaSelecionada, ehContador, ehPlataforma]);

  if (carregando) {
    return (
      <LayoutPrincipal>
        <div className="flex justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      </LayoutPrincipal>
    );
  }

  if (!painel) return null;

  return (
    <LayoutPrincipal>
      <div className="mb-6">
        <h1 className="flex items-center text-2xl font-bold md:text-3xl">
          <ShieldCheck className="mr-2 h-6 w-6" /> Painel de Licenças
        </h1>
        <p className="text-sm text-muted-foreground">{painel.propria.razaoSocial}</p>
      </div>

      <div className="mb-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Minhas licenças</h2>
        <ResumoEmpresa empresa={painel.propria} aoNavegar={(rota) => irParaEmpresa(painel.propria, rota)} />
      </div>

      {painel.carteira && (
        <div>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Carteira de empresas</h2>
          {painel.carteira.length === 0 ? (
            <Card>
              <CardContent className="flex h-24 items-center justify-center text-sm text-muted-foreground">
                Nenhuma empresa na carteira ainda.
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Empresa</TableHead>
                        <TableHead className="text-center">Ativas</TableHead>
                        <TableHead className="text-center">Atrasadas</TableHead>
                        <TableHead className="text-center">Em Andamento</TableHead>
                        <TableHead className="text-center">Concluídas</TableHead>
                        <TableHead>Avisos</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {painel.carteira.map((empresa: any) => (
                        <TableRow key={empresa.empresaId}>
                          <TableCell className="text-sm font-medium">{empresa.razaoSocial}</TableCell>
                          <TableCell
                            className="cursor-pointer text-center hover:bg-muted/50"
                            onClick={() => irParaEmpresa(empresa, ROTA_ATIVAS)}
                          >
                            {empresa.ativas}
                          </TableCell>
                          <TableCell
                            className="cursor-pointer text-center hover:bg-muted/50"
                            onClick={() => irParaEmpresa(empresa, ROTA_ATRASADAS)}
                          >
                            {empresa.atrasadas > 0 ? <Badge variant="destructive">{empresa.atrasadas}</Badge> : <Badge variant="success">0</Badge>}
                          </TableCell>
                          <TableCell
                            className="cursor-pointer text-center hover:bg-muted/50"
                            onClick={() => irParaEmpresa(empresa, ROTA_EM_ANDAMENTO)}
                          >
                            {empresa.emAndamento}
                          </TableCell>
                          <TableCell
                            className="cursor-pointer text-center hover:bg-muted/50"
                            onClick={() => irParaEmpresa(empresa, ROTA_CONCLUIDAS)}
                          >
                            {empresa.concluidas}
                          </TableCell>
                          <TableCell
                            className="cursor-pointer text-xs text-muted-foreground hover:bg-muted/50"
                            onClick={() => irParaEmpresa(empresa, ROTA_ATRASADAS)}
                          >
                            {empresa.licencasAtrasadas.length === 0
                              ? '—'
                              : empresa.licencasAtrasadas.map((l: any) => l.nome).join(', ')}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </LayoutPrincipal>
  );
}
