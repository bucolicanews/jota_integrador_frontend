import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, ReceiptText } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { obterPainelFiscal } from '../servicos/painelFiscal';
import { showError } from '../utils/toast';

const formatarData = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR');

/** `aplicavel=false` = regime nem usa essa declaração -- some do card. `ultimaConsulta=null` = ninguém consultou ainda (nunca dispara consulta nova sozinho, custaria crédito SERPRO). */
function BadgeDeclaracao({ status, rotulo }: { status: { aplicavel: boolean; ultimaConsulta: { consultadoEm: string } | null }; rotulo: string }) {
  if (!status.aplicavel) return null;
  if (!status.ultimaConsulta) {
    return <Badge variant="secondary">{rotulo}: nunca consultado</Badge>;
  }
  return <Badge variant="success">{rotulo}: consultado {formatarData(status.ultimaConsulta.consultadoEm.slice(0, 10))}</Badge>;
}

function ResumoEmpresa({ empresa }: { empresa: any }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className={empresa.dasVencidos > 0 ? 'border-l-4 border-red-500' : 'border-l-4 border-green-500'}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">DAS vencidos</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${empresa.dasVencidos > 0 ? 'text-red-600' : 'text-green-600'}`}>{empresa.dasVencidos}</div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-yellow-500">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">DAS pendentes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{empresa.dasPendentes}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Próximo vencimento</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{empresa.proximoVencimentoDas ? formatarData(empresa.proximoVencimentoDas) : '—'}</div>
          </CardContent>
        </Card>
      </div>
      <div className="flex flex-wrap gap-2">
        <BadgeDeclaracao status={empresa.declaracaoDefis} rotulo="DEFIS" />
        <BadgeDeclaracao status={empresa.declaracaoDasnSimei} rotulo="DASN-SIMEI" />
      </div>
    </div>
  );
}

export default function PainelFiscal() {
  const [painel, setPainel] = useState<any | null>(null);
  const [carregando, setCarregando] = useState(true);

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
        <ResumoEmpresa empresa={painel.propria} />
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
                          <TableCell className="text-center">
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
                          <TableCell className="text-center">{empresa.dasPendentes}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {empresa.proximoVencimentoDas ? formatarData(empresa.proximoVencimentoDas) : '—'}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              <BadgeDeclaracao status={empresa.declaracaoDefis} rotulo="DEFIS" />
                              <BadgeDeclaracao status={empresa.declaracaoDasnSimei} rotulo="DASN-SIMEI" />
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
