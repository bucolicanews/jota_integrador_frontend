import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Loader2, Users } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { obterPainelFolha } from '../servicos/painelFolha';
import { showError } from '../utils/toast';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';

const ROTA_ESOCIAL = '/esocial';
const ROTA_FOLHA_FUNCIONARIOS = { pathname: '/folha-pagamento', state: { abaInicial: 'funcionarios' } };
const ROTA_FOLHA_CALCULAR = { pathname: '/folha-pagamento', state: { abaInicial: 'calcular' } };

function rotuloCompetencia(competencia: string): string {
  const [ano, mes] = competencia.split('-');
  const nomes = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  return `${nomes[Number(mes) - 1]}/${ano}`;
}

function BadgeEsocial({ esocial, aoClicar }: { esocial: { importado: boolean; status: string | null }; aoClicar: () => void }) {
  const texto = !esocial.importado
    ? 'eSocial: nenhuma importação neste mês'
    : esocial.status === 'com_lancamento'
      ? 'eSocial: importado e lançado'
      : 'eSocial: importado, lançamento pendente';
  const variante: 'secondary' | 'success' | 'warning' = !esocial.importado
    ? 'secondary'
    : esocial.status === 'com_lancamento'
      ? 'success'
      : 'warning';
  return (
    <Badge variant={variante} className="cursor-pointer hover:opacity-80" onClick={aoClicar}>
      {texto}
    </Badge>
  );
}

function ResumoEmpresa({ empresa, aoNavegar }: { empresa: any; aoNavegar: (rota: any) => void }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Card className="cursor-pointer border-l-4 border-blue-500 transition-colors hover:bg-muted/50" onClick={() => aoNavegar(ROTA_FOLHA_FUNCIONARIOS)}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Funcionários ativos</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{empresa.funcionariosAtivos}</div>
          </CardContent>
        </Card>
        <Card
          className={`cursor-pointer transition-colors hover:bg-muted/50 ${empresa.folha.funcionariosSemFolha > 0 ? 'border-l-4 border-red-500' : 'border-l-4 border-green-500'}`}
          onClick={() => aoNavegar(ROTA_FOLHA_CALCULAR)}
        >
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Sem folha calculada</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${empresa.folha.funcionariosSemFolha > 0 ? 'text-red-600' : 'text-green-600'}`}>
              {empresa.folha.funcionariosSemFolha}
            </div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer border-l-4 border-yellow-500 transition-colors hover:bg-muted/50" onClick={() => aoNavegar(ROTA_FOLHA_CALCULAR)}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Pendentes de lançamento</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{empresa.folha.pendentesDeLancamento}</div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer border-l-4 border-green-500 transition-colors hover:bg-muted/50" onClick={() => aoNavegar(ROTA_FOLHA_CALCULAR)}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Com lançamento</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center text-2xl font-bold text-green-600">
              <CheckCircle2 className="mr-1 h-5 w-5" /> {empresa.folha.comLancamento}
            </div>
          </CardContent>
        </Card>
      </div>
      <div className="flex flex-wrap gap-2">
        <BadgeEsocial esocial={empresa.esocial} aoClicar={() => aoNavegar(ROTA_ESOCIAL)} />
      </div>
    </div>
  );
}

export default function PainelFolha() {
  const [painel, setPainel] = useState<any | null>(null);
  const [carregando, setCarregando] = useState(true);
  const navegar = useNavigate();
  const { selecionarEmpresa } = useEmpresaAtiva();

  function irParaPropria(rota: any) {
    navegar(rota.pathname ?? rota, rota.state ? { state: rota.state } : undefined);
  }

  function irParaEmpresaDaCarteira(empresa: any, rota: any) {
    selecionarEmpresa({ id: empresa.empresaId, razaoSocial: empresa.razaoSocial, cnpj: empresa.cnpj });
    navegar(rota.pathname ?? rota, rota.state ? { state: rota.state } : undefined);
  }

  useEffect(() => {
    obterPainelFolha()
      .then(setPainel)
      .catch((e: any) => showError(e.message ?? 'Não foi possível carregar o painel de folha'))
      .finally(() => setCarregando(false));
  }, []);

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
          <Users className="mr-2 h-6 w-6" /> Painel de Folha
        </h1>
        <p className="text-sm text-muted-foreground">
          {painel.propria.razaoSocial} -- competência {rotuloCompetencia(painel.propria.folha.competencia)}
        </p>
      </div>

      <div className="mb-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Minha folha</h2>
        <ResumoEmpresa empresa={painel.propria} aoNavegar={irParaPropria} />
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
                        <TableHead className="text-center">Ativos</TableHead>
                        <TableHead className="text-center">Sem folha</TableHead>
                        <TableHead className="text-center">Pendentes</TableHead>
                        <TableHead className="text-center">Com lançamento</TableHead>
                        <TableHead>eSocial</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {painel.carteira.map((empresa: any) => (
                        <TableRow key={empresa.empresaId}>
                          <TableCell className="text-sm font-medium">{empresa.razaoSocial}</TableCell>
                          <TableCell
                            className="cursor-pointer text-center hover:bg-muted/50"
                            onClick={() => irParaEmpresaDaCarteira(empresa, ROTA_FOLHA_FUNCIONARIOS)}
                          >
                            {empresa.funcionariosAtivos}
                          </TableCell>
                          <TableCell
                            className="cursor-pointer text-center hover:bg-muted/50"
                            onClick={() => irParaEmpresaDaCarteira(empresa, ROTA_FOLHA_CALCULAR)}
                          >
                            {empresa.folha.funcionariosSemFolha > 0 ? (
                              <Badge variant="destructive">{empresa.folha.funcionariosSemFolha}</Badge>
                            ) : (
                              <Badge variant="success">0</Badge>
                            )}
                          </TableCell>
                          <TableCell
                            className="cursor-pointer text-center hover:bg-muted/50"
                            onClick={() => irParaEmpresaDaCarteira(empresa, ROTA_FOLHA_CALCULAR)}
                          >
                            {empresa.folha.pendentesDeLancamento}
                          </TableCell>
                          <TableCell
                            className="cursor-pointer text-center hover:bg-muted/50"
                            onClick={() => irParaEmpresaDaCarteira(empresa, ROTA_FOLHA_CALCULAR)}
                          >
                            {empresa.folha.comLancamento}
                          </TableCell>
                          <TableCell
                            className="cursor-pointer hover:bg-muted/50"
                            onClick={() => irParaEmpresaDaCarteira(empresa, ROTA_ESOCIAL)}
                          >
                            <BadgeEsocial esocial={empresa.esocial} aoClicar={() => irParaEmpresaDaCarteira(empresa, ROTA_ESOCIAL)} />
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
