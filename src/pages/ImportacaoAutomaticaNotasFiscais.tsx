import { useCallback, useEffect, useState } from 'react';
import { CloudDownload, Loader2, RefreshCw } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import { obterStatusDistribuicaoDfe, sincronizarDistribuicaoDfe } from '../servicos/notasFiscais';
import { showError, showSuccess } from '../utils/toast';

interface EstadoDistribuicaoDfe {
  ultNsu: string;
  maxNsu: string;
  ultimaConsultaEm: string | null;
  bloqueadoAte: string | null;
}

// Mesmo formato de PainelNotasFiscais.tsx (agente local) -- nenhum util compartilhado ainda.
function formatarRelativo(iso: string | null): string {
  if (!iso) return 'nunca verificou';
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutos = Math.floor(diffMs / 60000);
  if (minutos < 1) return 'agora mesmo';
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `há ${horas}h`;
  const dias = Math.floor(horas / 24);
  return `há ${dias} dia(s)`;
}

function formatarHorario(iso: string): string {
  const data = new Date(iso);
  const hoje = new Date();
  const mesmoDia = data.toDateString() === hoje.toDateString();
  const hora = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return mesmoDia ? hora : `${data.toLocaleDateString('pt-BR')} ${hora}`;
}

export default function ImportacaoAutomaticaNotasFiscais() {
  const { empresaId } = useEmpresaAtiva();
  const [carregando, setCarregando] = useState(true);
  const [status, setStatus] = useState<EstadoDistribuicaoDfe | null>(null);
  const [sincronizando, setSincronizando] = useState(false);

  const recarregar = useCallback(() => {
    if (!empresaId) return;
    setCarregando(true);
    obterStatusDistribuicaoDfe(empresaId)
      .then(setStatus)
      .catch((erro) => showError(erro.message))
      .finally(() => setCarregando(false));
  }, [empresaId]);

  useEffect(() => {
    recarregar();
  }, [recarregar]);

  async function sincronizarAgora() {
    if (!empresaId) return;
    setSincronizando(true);
    try {
      const { notasImportadas } = await sincronizarDistribuicaoDfe(empresaId);
      showSuccess(
        notasImportadas > 0
          ? `Verificação concluída -- ${notasImportadas} nota${notasImportadas > 1 ? 's' : ''} importada${notasImportadas > 1 ? 's' : ''}.`
          : 'Verificação concluída -- nenhuma nota nova encontrada.',
      );
      recarregar();
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível verificar agora');
    } finally {
      setSincronizando(false);
    }
  }

  if (!empresaId) return null;

  const bloqueadoAteNoFuturo = status?.bloqueadoAte && new Date(status.bloqueadoAte) > new Date();
  const nuncaSincronizado = !carregando && !status;
  const corBorda = nuncaSincronizado ? 'border-gray-300' : bloqueadoAteNoFuturo ? 'border-blue-500' : 'border-green-500';
  const corIcone = nuncaSincronizado ? 'text-gray-400' : bloqueadoAteNoFuturo ? 'text-blue-600' : 'text-green-600';

  return (
    <LayoutPrincipal>
      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="flex items-center text-2xl font-bold md:text-3xl">
          <CloudDownload className="mr-2 h-6 w-6" /> Importação Automática
        </h1>
      </div>

      <p className="mb-6 max-w-2xl text-sm text-muted-foreground">
        Busca automaticamente, a cada hora, as notas fiscais de compra (NF-e/NFC-e) já autorizadas na SEFAZ, usando o
        certificado digital próprio cadastrado da empresa. Funciona em paralelo ao agente local -- nenhuma nota é
        importada duas vezes, mesmo que as duas fontes capturem a mesma nota.
      </p>

      {carregando ? (
        <div className="flex h-32 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : (
        <Card className={cn('border-l-4', corBorda)}>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between text-base">
              <span className="flex items-center gap-2">
                <CloudDownload className={cn('h-5 w-5', corIcone)} />
                {nuncaSincronizado ? 'Ainda não verificado' : bloqueadoAteNoFuturo ? 'Aguardando próxima janela' : 'Em dia'}
              </span>
              {!nuncaSincronizado && (
                <Badge variant={bloqueadoAteNoFuturo ? 'info' : 'success'}>
                  {bloqueadoAteNoFuturo ? 'Aguardando' : 'Verificando automaticamente'}
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {nuncaSincronizado
                ? 'Nenhuma verificação na SEFAZ foi feita ainda pra esta empresa -- cadastre um certificado digital próprio (Certificados) e aguarde a próxima rodada, ou clique em "Verificar agora".'
                : `Última verificação: ${formatarRelativo(status!.ultimaConsultaEm)}.`}
            </p>
            {status?.bloqueadoAte && (
              <p className="text-sm text-muted-foreground">
                {bloqueadoAteNoFuturo ? 'Próxima verificação prevista: ' : 'Liberado desde: '}
                {formatarHorario(status.bloqueadoAte)}
              </p>
            )}

            <div>
              <Button type="button" variant="outline" disabled={sincronizando || !!bloqueadoAteNoFuturo} onClick={sincronizarAgora}>
                {sincronizando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                Verificar agora
              </Button>
              {bloqueadoAteNoFuturo && (
                <p className="mt-1 text-xs text-muted-foreground">
                  A SEFAZ limita a 1 verificação por hora -- aguarde até {formatarHorario(status!.bloqueadoAte!)} pra verificar manualmente de novo.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </LayoutPrincipal>
  );
}
