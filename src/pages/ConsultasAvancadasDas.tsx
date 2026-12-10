import { useEffect, useState } from 'react';
import { FileSearch, Loader2 } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import { consultarUltimaDeclaracaoPgdasd, contarDocumentosArrecadacao, emitirComprovanteArrecadacao, listarHistoricoConsultaDas } from '../servicos/das';
import { executarComAvisoDeCredito } from '../servicos/creditos';
import { showError, showSuccess } from '../utils/toast';

const mesAtual = () => new Date().toISOString().slice(0, 7).replace('-', '');
const formatarDataHora = (iso: string) => new Date(iso).toLocaleString('pt-BR');

// idServico exatos do backend -- mesma chave usada em GET .../das/historico/:idServico.
const ID_SERVICO = {
  ultimaDeclaracao: 'CONSULTIMADECREC14',
  comprovante: 'COMPARRECADACAO72',
  contarDocumentos: 'CONTACONSDOCARRPG73',
};

/**
 * Página dedicada a consultas avulsas de PGDASD (Simples Nacional) e PAGTOWEB (geral,
 * qualquer regime) -- não coube em Das.tsx (já com 700+ linhas, ciclo de sync periódico).
 * Ferramentas exclusivas de MEI saíram de aqui pra `src/pages/mei/` (módulo próprio no
 * menu lateral, 2026-12-03). Cada consulta bem-sucedida fica salva (histórico, "pra não
 * precisar rodar de novo") -- reabrir um item antigo da lista nunca chama o SERPRO.
 */
export default function ConsultasAvancadasDas() {
  const { empresaId, ehContador, ehPlataforma } = useEmpresaAtiva();
  const podeVerCredito = ehContador || ehPlataforma;

  // -- CONSULTIMADECREC14 --
  const [periodoDeclaracao, setPeriodoDeclaracao] = useState(mesAtual());
  const [consultandoDeclaracao, setConsultandoDeclaracao] = useState(false);
  const [historicoDeclaracao, setHistoricoDeclaracao] = useState<any[]>([]);

  useEffect(() => {
    if (!empresaId) return;
    listarHistoricoConsultaDas(empresaId, ID_SERVICO.ultimaDeclaracao).then(setHistoricoDeclaracao).catch(() => setHistoricoDeclaracao([]));
  }, [empresaId]);

  async function consultarUltimaDeclaracao() {
    if (!empresaId) return;
    setConsultandoDeclaracao(true);
    try {
      const { resultado: registro, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => consultarUltimaDeclaracaoPgdasd(empresaId, periodoDeclaracao));
      setHistoricoDeclaracao((atual) => [registro, ...atual]);
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível consultar a última declaração');
    } finally {
      setConsultandoDeclaracao(false);
    }
  }

  // -- COMPARRECADACAO72 --
  const [numeroDocumentoComprovante, setNumeroDocumentoComprovante] = useState('');
  const [emitindoComprovante, setEmitindoComprovante] = useState(false);
  const [historicoComprovante, setHistoricoComprovante] = useState<any[]>([]);

  useEffect(() => {
    if (!empresaId) return;
    listarHistoricoConsultaDas(empresaId, ID_SERVICO.comprovante).then(setHistoricoComprovante).catch(() => setHistoricoComprovante([]));
  }, [empresaId]);

  async function emitirComprovante() {
    if (!empresaId || !numeroDocumentoComprovante) return;
    setEmitindoComprovante(true);
    try {
      const { resultado: registro, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => emitirComprovanteArrecadacao(empresaId, numeroDocumentoComprovante));
      setHistoricoComprovante((atual) => [registro, ...atual]);
      if (registro.resultado?.comprovanteUrl) window.open(registro.resultado.comprovanteUrl, '_blank', 'noopener,noreferrer');
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível emitir o comprovante');
    } finally {
      setEmitindoComprovante(false);
    }
  }

  /** Reabre o PDF de um item antigo do histórico -- só regenera a signed URL, nunca chama o SERPRO de novo. */
  async function reabrirComprovante(idServicoRegistro: string, registroId: string) {
    if (!empresaId) return;
    const lista = await listarHistoricoConsultaDas(empresaId, idServicoRegistro);
    const item = lista.find((r: any) => r.id === registroId);
    if (item?.resultado?.comprovanteUrl) window.open(item.resultado.comprovanteUrl, '_blank', 'noopener,noreferrer');
  }

  // -- CONTACONSDOCARRPG73 --
  const [dataInicioContagem, setDataInicioContagem] = useState('');
  const [dataFimContagem, setDataFimContagem] = useState('');
  const [contando, setContando] = useState(false);
  const [historicoContagem, setHistoricoContagem] = useState<any[]>([]);

  useEffect(() => {
    if (!empresaId) return;
    listarHistoricoConsultaDas(empresaId, ID_SERVICO.contarDocumentos).then(setHistoricoContagem).catch(() => setHistoricoContagem([]));
  }, [empresaId]);

  async function contarDocumentos() {
    if (!empresaId) return;
    setContando(true);
    try {
      const { resultado: registro } = await executarComAvisoDeCredito(empresaId, () =>
        contarDocumentosArrecadacao(empresaId, { dataInicio: dataInicioContagem || undefined, dataFim: dataFimContagem || undefined }),
      );
      setHistoricoContagem((atual) => [registro, ...atual]);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível contar os documentos');
    } finally {
      setContando(false);
    }
  }

  if (!empresaId) {
    return (
      <LayoutPrincipal>
        <p className="text-sm text-muted-foreground">Selecione uma empresa.</p>
      </LayoutPrincipal>
    );
  }

  return (
    <LayoutPrincipal>
      <h1 className="mb-4 flex items-center text-2xl font-bold md:text-3xl">
        <FileSearch className="mr-2 h-6 w-6" /> Consultas Avançadas (DAS)
      </h1>

      <Tabs defaultValue="ultima-declaracao" className="w-full">
        <TabsList className="flex h-auto w-full flex-col items-center gap-1.5 sm:flex-row sm:flex-wrap sm:justify-start">
          <TabsTrigger
            value="ultima-declaracao"
            className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto"
          >
            Última Declaração
          </TabsTrigger>
          <TabsTrigger
            value="comprovante"
            className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto"
          >
            Comprovante de Pagamento
          </TabsTrigger>
          <TabsTrigger
            value="contar-documentos"
            className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto"
          >
            Contar Documentos Pagos
          </TabsTrigger>
        </TabsList>

        <TabsContent value="ultima-declaracao">
          <Card className="mt-4 max-w-2xl">
            <CardContent className="space-y-3 p-6">
              <p className="text-sm text-muted-foreground">
                Consulta a última declaração PGDAS-D transmitida pra um período, sem precisar saber o número do recibo de antemão.
              </p>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:gap-2">
                <div>
                  <Label htmlFor="periodo-declaracao">Período (AAAAMM)</Label>
                  <Input id="periodo-declaracao" value={periodoDeclaracao} onChange={(e) => setPeriodoDeclaracao(e.target.value)} className="w-32" />
                </div>
                <Button onClick={consultarUltimaDeclaracao} disabled={consultandoDeclaracao} className="w-full sm:w-auto">
                  {consultandoDeclaracao ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Consultar
                </Button>
              </div>
              {historicoDeclaracao.length > 0 && (
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-medium text-muted-foreground">Consultas já feitas</p>
                  {historicoDeclaracao.map((item) => (
                    <div key={item.id} className="flex flex-col gap-2 rounded-md border p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="break-words">Nº {item.resultado.numeroDeclaracao ?? '-'} <span className="text-xs text-muted-foreground">({item.resultado.periodoApuracao})</span></p>
                        <p className="text-xs text-muted-foreground">{formatarDataHora(item.criadoEm)}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {item.resultado.reciboUrl && <Button size="sm" variant="outline" onClick={() => window.open(item.resultado.reciboUrl, '_blank', 'noopener,noreferrer')}>Ver recibo</Button>}
                        {item.resultado.declaracaoUrl && <Button size="sm" variant="outline" onClick={() => window.open(item.resultado.declaracaoUrl, '_blank', 'noopener,noreferrer')}>Ver declaração</Button>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="comprovante">
          <Card className="mt-4 max-w-2xl">
            <CardContent className="space-y-3 p-6">
              <p className="text-sm text-muted-foreground">Emite o comprovante de arrecadação em PDF a partir do número do documento de pagamento (PAGTOWEB).</p>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:gap-2">
                <div className="min-w-0 flex-1 sm:flex-none">
                  <Label htmlFor="numero-documento-comprovante">Número do documento</Label>
                  <Input id="numero-documento-comprovante" value={numeroDocumentoComprovante} onChange={(e) => setNumeroDocumentoComprovante(e.target.value)} className="w-full sm:w-56" />
                </div>
                <Button onClick={emitirComprovante} disabled={emitindoComprovante || !numeroDocumentoComprovante} className="w-full sm:w-auto">
                  {emitindoComprovante ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Emitir comprovante
                </Button>
              </div>
              {historicoComprovante.length > 0 && (
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-medium text-muted-foreground">Já emitidos</p>
                  {historicoComprovante.map((item) => (
                    <div key={item.id} className="flex flex-col gap-2 rounded-md border p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p>Documento {item.resultado.numeroDocumento}</p>
                        <p className="text-xs text-muted-foreground">{formatarDataHora(item.criadoEm)}</p>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => reabrirComprovante(ID_SERVICO.comprovante, item.id)}>Baixar</Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="contar-documentos">
          <Card className="mt-4 max-w-2xl">
            <CardContent className="space-y-3 p-6">
              <p className="text-sm text-muted-foreground">Conta quantos documentos de arrecadação foram pagos num período (sem filtro de data, usa a janela padrão do SERPRO).</p>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:gap-2">
                <div>
                  <Label htmlFor="data-inicio-contagem">De</Label>
                  <Input id="data-inicio-contagem" type="date" value={dataInicioContagem} onChange={(e) => setDataInicioContagem(e.target.value)} className="w-40" />
                </div>
                <div>
                  <Label htmlFor="data-fim-contagem">Até</Label>
                  <Input id="data-fim-contagem" type="date" value={dataFimContagem} onChange={(e) => setDataFimContagem(e.target.value)} className="w-40" />
                </div>
                <Button onClick={contarDocumentos} disabled={contando} className="w-full sm:w-auto">
                  {contando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Contar
                </Button>
              </div>
              {historicoContagem.length > 0 && (
                <div className="space-y-1 pt-2">
                  <p className="text-xs font-medium text-muted-foreground">Já consultadas</p>
                  {historicoContagem.map((item) => (
                    <p key={item.id} className="text-sm">
                      {formatarDataHora(item.criadoEm)}
                      {(item.resultado.dataInicio || item.resultado.dataFim) && ` (${item.resultado.dataInicio ?? '...'} a ${item.resultado.dataFim ?? '...'})`}
                      : <span className="font-medium">{item.resultado.quantidade ?? '-'}</span> documento(s)
                    </p>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </LayoutPrincipal>
  );
}
