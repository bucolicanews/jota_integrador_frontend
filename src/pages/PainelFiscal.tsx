import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Loader2, ReceiptText } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { obterPainelFiscal } from '../servicos/painelFiscal';
import { showError } from '../utils/toast';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';

const formatarData = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR');

const ROTA_DAS = '/das';
const ROTA_DEFIS = '/simples-nacional/defis';
const ROTA_DASN_SIMEI = '/mei/declaracao-anual';

/** `aplicavel=false` = regime nem usa essa declaração -- some do card. `ultimaConsulta=null` = ninguém consultou ainda (nunca dispara consulta nova sozinho, custaria crédito SERPRO). */
function BadgeDeclaracao({ status, rotulo, aoClicar }: { status: { aplicavel: boolean; ultimaConsulta: { consultadoEm: string } | null }; rotulo: string; aoClicar: () => void }) {
  if (!status.aplicavel) return null;
  const variante = status.ultimaConsulta ? 'success' : 'secondary';
  const texto = status.ultimaConsulta
    ? `${rotulo}: consultado ${formatarData(status.ultimaConsulta.consultadoEm.slice(0, 10))}`
    : `${rotulo}: nunca consultado`;
  return (
    <Badge variant={variante} className="cursor-pointer hover:opacity-80" onClick={aoClicar}>
      {texto}
    </Badge>
  );
}

function ResumoEmpresa({ empresa, aoNavegar }: { empresa: any; aoNavegar: (rota: string) => void }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card
          className={`cursor-pointer transition-colors hover:bg-muted/50 ${empresa.dasVencidos > 0 ? 'border-l-4 border-red-500' : 'border-l-4 border-green-500'}`}
          onClick={() => aoNavegar(ROTA_DAS)}
        >
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">DAS vencidos</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${empresa.dasVencidos > 0 ? 'text-red-600' : 'text-green-600'}`}>{empresa.dasVencidos}</div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer border-l-4 border-yellow-500 transition-colors hover:bg-muted/50" onClick={() => aoNavegar(ROTA_DAS)}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">DAS pendentes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{empresa.dasPendentes}</div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer transition-colors hover:bg-muted/50" onClick={() => aoNavegar(ROTA_DAS)}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Próximo vencimento</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{empresa.proximoVencimentoDas ? formatarData(empresa.proximoVencimentoDas) : '—'}</div>
          </CardContent>
        </Card>
      </div>
      <div className="flex flex-wrap gap-2">
        <BadgeDeclaracao status={empresa.declaracaoDefis} rotulo="DEFIS" aoClicar={() => aoNavegar(ROTA_DEFIS)} />
        <BadgeDeclaracao status={empresa.declaracaoDasnSimei} rotulo="DASN-SIMEI" aoClicar={() => aoNavegar(ROTA_DASN_SIMEI)} />
      </div>
    </div>
  );
}

export default function PainelFiscal() {
  const [painel, setPainel] = useState<any | null>(null);
  const [carregando, setCarregando] = useState(true);
  const navegar = useNavigate();
  const { selecionarEmpresa } = useEmpresaAtiva();

  // Própria já é a empresa ativa -- só navega. Carteira (visão contador) precisa trocar a
  // empresa ativa pro mesmo seletor do Header antes, senão a tela de destino carrega dado
  // errado (da empresa ativa anterior).
  function irParaPropria(rota: string) {
    navegar(rota);
  }

  function irParaEmpresaDaCarteira(empresa: any, rota: string) {
    selecionarEmpresa({ id: empresa.empresaId, razaoSocial: empresa.razaoSocial, cnpj: empresa.cnpj });
    navegar(rota);
  }

  useEffect(() => {
    obterPainelFiscal()
      .then(setPainel)
      .catch((e: any) => showError(e.message ?? 'Não foi possível carregar o painel fiscal'))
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
          <ReceiptText className="mr-2 h-6 w-6" /> Painel Fiscal
        </h1>
        <p className="text-sm text-muted-foreground">{painel.propria.razaoSocial}</p>
      </div>

      <div className="mb-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Minha operação</h2>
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
                        <TableHead className="text-center">DAS vencidos</TableHead>
                        <TableHead className="text-center">DAS pendentes</TableHead>
                        <TableHead>Próximo vencimento</TableHead>
                        <TableHead>Declarações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {painel.carteira.map((empresa: any) => (
                        <TableRow key={empresa.empresaId}>
                          <TableCell className="text-sm font-medium">{empresa.razaoSocial}</TableCell>
                          <TableCell
                            className="cursor-pointer text-center hover:bg-muted/50"
                            onClick={() => irParaEmpresaDaCarteira(empresa, ROTA_DAS)}
                          >
                            {empresa.dasVencidos > 0 ? (
                              <Badge variant="destructive">
                                <AlertTriangle className="mr-1 h-3 w-3" /> {empresa.dasVencidos}
                              </Badge>
                            ) : (
                              <Badge variant="success">
                                <CheckCircle2 className="mr-1 h-3 w-3" /> 0
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell
                            className="cursor-pointer text-center hover:bg-muted/50"
                            onClick={() => irParaEmpresaDaCarteira(empresa, ROTA_DAS)}
                          >
                            {empresa.dasPendentes}
                          </TableCell>
                          <TableCell
                            className="cursor-pointer text-sm text-muted-foreground hover:bg-muted/50"
                            onClick={() => irParaEmpresaDaCarteira(empresa, ROTA_DAS)}
                          >
                            {empresa.proximoVencimentoDas ? formatarData(empresa.proximoVencimentoDas) : '—'}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              <BadgeDeclaracao
                                status={empresa.declaracaoDefis}
                                rotulo="DEFIS"
                                aoClicar={() => irParaEmpresaDaCarteira(empresa, ROTA_DEFIS)}
                              />
                              <BadgeDeclaracao
                                status={empresa.declaracaoDasnSimei}
                                rotulo="DASN-SIMEI"
                                aoClicar={() => irParaEmpresaDaCarteira(empresa, ROTA_DASN_SIMEI)}
                              />
                            </div>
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
