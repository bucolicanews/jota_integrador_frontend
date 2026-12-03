import { useEffect, useState } from 'react';
import { AlertTriangle, FileSignature, Loader2 } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import BarraAcoesFixaMobile from '../components/layout/BarraAcoesFixaMobile';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import { consultarUltimaDeclaracaoDasnSimei, emitirDasExcessoDasnSimei, listarHistoricoConsultaDas, transmitirDeclaracaoDasnSimei } from '../servicos/das';
import { obterEmpresa } from '../servicos/empresas';
import { executarComAvisoDeCredito } from '../servicos/creditos';
import { showError, showSuccess } from '../utils/toast';

const anoAtual = () => String(new Date().getFullYear());
const formatarDataHora = (iso: string) => new Date(iso).toLocaleString('pt-BR');

const ID_SERVICO = { transmitir: 'TRANSDECLARACAO151', consultar: 'CONSULTIMADECREC152', excesso: 'GERARDASEXCESSO153' };

/**
 * DASN-SIMEI (declaração anual do MEI) -- módulo MEI. A ação principal (Transmitir) é a
 * única AÇÃO IRREVERSÍVEL da página, por isso ganha um CTA fixo no rodapé no mobile
 * (`BarraAcoesFixaMobile`) além do botão inline no card -- sempre alcançável sem rolar.
 */
export default function MeiDeclaracaoAnual() {
  const { empresaId, ehContador, ehPlataforma } = useEmpresaAtiva();
  const podeVerCredito = ehContador || ehPlataforma;
  const [naoAplicavel, setNaoAplicavel] = useState(false);
  const [carregandoRegime, setCarregandoRegime] = useState(true);

  useEffect(() => {
    if (!empresaId) return;
    setCarregandoRegime(true);
    obterEmpresa(empresaId)
      .then((empresa: any) => setNaoAplicavel(empresa.regimeTributario !== 'mei'))
      .catch(() => setNaoAplicavel(false))
      .finally(() => setCarregandoRegime(false));
  }, [empresaId]);

  const [anoDasnSimei, setAnoDasnSimei] = useState(anoAtual());
  const [valorReceitaComercio, setValorReceitaComercio] = useState('0');
  const [valorReceitaServico, setValorReceitaServico] = useState('0');
  const [indicadorEmpregado, setIndicadorEmpregado] = useState(false);
  const [dialogTransmitirAberto, setDialogTransmitirAberto] = useState(false);
  const [confirmacaoAno, setConfirmacaoAno] = useState('');
  const [transmitindoDeclaracaoAnual, setTransmitindoDeclaracaoAnual] = useState(false);
  const [historicoTransmissaoAnual, setHistoricoTransmissaoAnual] = useState<any[]>([]);
  const [consultandoDeclaracaoAnual, setConsultandoDeclaracaoAnual] = useState(false);
  const [historicoConsultaAnual, setHistoricoConsultaAnual] = useState<any[]>([]);
  const [emitindoExcesso, setEmitindoExcesso] = useState(false);
  const [historicoExcesso, setHistoricoExcesso] = useState<any[]>([]);

  useEffect(() => {
    if (!empresaId) return;
    listarHistoricoConsultaDas(empresaId, ID_SERVICO.transmitir).then(setHistoricoTransmissaoAnual).catch(() => setHistoricoTransmissaoAnual([]));
    listarHistoricoConsultaDas(empresaId, ID_SERVICO.consultar).then(setHistoricoConsultaAnual).catch(() => setHistoricoConsultaAnual([]));
    listarHistoricoConsultaDas(empresaId, ID_SERVICO.excesso).then(setHistoricoExcesso).catch(() => setHistoricoExcesso([]));
  }, [empresaId]);

  async function confirmarTransmissaoAnual() {
    if (!empresaId) return;
    setTransmitindoDeclaracaoAnual(true);
    try {
      const { resultado: registro, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () =>
        transmitirDeclaracaoDasnSimei(empresaId, {
          anoCalendario: anoDasnSimei,
          valorReceitaComercio: Number(valorReceitaComercio),
          valorReceitaServico: Number(valorReceitaServico),
          indicadorEmpregado,
        }),
      );
      setHistoricoTransmissaoAnual((atual) => [registro, ...atual]);
      setDialogTransmitirAberto(false);
      showSuccess('Declaração anual (DASN-SIMEI) transmitida pro SERPRO.');
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível transmitir a declaração');
    } finally {
      setTransmitindoDeclaracaoAnual(false);
    }
  }

  async function consultarDeclaracaoAnual() {
    if (!empresaId) return;
    setConsultandoDeclaracaoAnual(true);
    try {
      const { resultado: registro, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => consultarUltimaDeclaracaoDasnSimei(empresaId, anoDasnSimei));
      setHistoricoConsultaAnual((atual) => [registro, ...atual]);
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível consultar a declaração');
    } finally {
      setConsultandoDeclaracaoAnual(false);
    }
  }

  async function emitirExcesso() {
    if (!empresaId) return;
    setEmitindoExcesso(true);
    try {
      const { resultado: registro, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => emitirDasExcessoDasnSimei(empresaId, anoDasnSimei));
      setHistoricoExcesso((atual) => [registro, ...atual]);
      if (podeVerCredito) showSuccess(gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível emitir o DAS de excesso');
    } finally {
      setEmitindoExcesso(false);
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
        <FileSignature className="mr-2 h-6 w-6" /> Declaração Anual (DASN-SIMEI)
      </h1>

      {carregandoRegime ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : naoAplicavel ? (
        <p className="text-sm text-muted-foreground">Este módulo é aplicável apenas a empresas MEI.</p>
      ) : (
      <>
      {/* pb-24: reserva espaço pra BarraAcoesFixaMobile não cobrir o último card no mobile. */}
      <div className="pb-24 md:pb-0">
        <div className="max-w-2xl space-y-4">
          <div>
            <Label htmlFor="ano-dasn-simei">Ano-calendário (AAAA)</Label>
            <Input id="ano-dasn-simei" value={anoDasnSimei} onChange={(e) => setAnoDasnSimei(e.target.value)} className="w-24" />
          </div>

          <Card>
            <CardContent className="space-y-3 p-4">
              <p className="text-sm font-medium">Transmitir declaração</p>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:gap-2">
                <div className="min-w-0 flex-1 sm:flex-none">
                  <Label htmlFor="receita-comercio">Receita bruta total -- comércio/indústria</Label>
                  <Input id="receita-comercio" type="number" value={valorReceitaComercio} onChange={(e) => setValorReceitaComercio(e.target.value)} className="w-full sm:w-48" />
                </div>
                <div className="min-w-0 flex-1 sm:flex-none">
                  <Label htmlFor="receita-servico">Receita bruta total -- serviço</Label>
                  <Input id="receita-servico" type="number" value={valorReceitaServico} onChange={(e) => setValorReceitaServico(e.target.value)} className="w-full sm:w-48" />
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={indicadorEmpregado} onChange={(e) => setIndicadorEmpregado(e.target.checked)} />
                  Teve empregado no ano
                </label>
              </div>
              {/* Botão inline continua pro desktop (BarraAcoesFixaMobile só aparece abaixo de md) -- mesma ação, md:inline-flex garante que não fica duplicado visualmente no mobile. */}
              <Button variant="destructive" className="hidden w-full md:inline-flex md:w-auto" onClick={() => { setConfirmacaoAno(''); setDialogTransmitirAberto(true); }}>
                Transmitir declaração anual
              </Button>
              {historicoTransmissaoAnual.length > 0 && (
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-medium text-muted-foreground">Já transmitidas</p>
                  {historicoTransmissaoAnual.map((item) => (
                    <div key={item.id} className="flex flex-col gap-2 rounded-md border p-2 text-sm sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="break-words">Ano {item.resultado.anoCalendario} -- idDeclaração {item.resultado.idDeclaracao ?? '-'}</p>
                        <p className="text-xs text-muted-foreground">{formatarDataHora(item.criadoEm)}</p>
                      </div>
                      {item.resultado.reciboUrl && <Button size="sm" variant="outline" onClick={() => window.open(item.resultado.reciboUrl, '_blank', 'noopener,noreferrer')}>Ver recibo</Button>}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3 p-4">
              <p className="text-sm font-medium">Consultar declaração já transmitida</p>
              <Button onClick={consultarDeclaracaoAnual} disabled={consultandoDeclaracaoAnual} className="w-full sm:w-auto">
                {consultandoDeclaracaoAnual ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Consultar
              </Button>
              {historicoConsultaAnual.length > 0 && (
                <div className="space-y-2 pt-2">
                  {historicoConsultaAnual.map((item) => (
                    <div key={item.id} className="rounded-md border p-2 text-sm">
                      <p className="text-xs text-muted-foreground">{formatarDataHora(item.criadoEm)} -- ano {item.resultado.anoCalendario}</p>
                      {(item.resultado.declaracoes ?? []).length === 0 ? (
                        <p className="text-muted-foreground">Nenhuma declaração encontrada pra esse ano.</p>
                      ) : (
                        item.resultado.declaracoes.map((d: any, i: number) => (
                          <div key={i} className="flex flex-wrap items-center justify-between gap-2 py-1">
                            <span>idDeclaração {d.idDeclaracao ?? '-'}</span>
                            {d.reciboUrl && <Button size="sm" variant="outline" onClick={() => window.open(d.reciboUrl, '_blank', 'noopener,noreferrer')}>Ver recibo</Button>}
                          </div>
                        ))
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3 p-4">
              <p className="text-sm font-medium">DAS de excesso de receita bruta</p>
              <Button onClick={emitirExcesso} disabled={emitindoExcesso} className="w-full sm:w-auto">
                {emitindoExcesso ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Emitir
              </Button>
              {historicoExcesso.length > 0 && (
                <div className="space-y-2 pt-2">
                  {historicoExcesso.map((item) => (
                    <div key={item.id} className="flex flex-col gap-2 rounded-md border p-2 text-sm sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p>Valor total: {item.resultado.valorTotal ?? '-'}</p>
                        <p className="text-xs text-muted-foreground">{formatarDataHora(item.criadoEm)}</p>
                      </div>
                      {item.resultado.documentoUrl && <Button size="sm" variant="outline" onClick={() => window.open(item.resultado.documentoUrl, '_blank', 'noopener,noreferrer')}>Ver PDF</Button>}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <BarraAcoesFixaMobile>
        <Button variant="destructive" className="w-full" onClick={() => { setConfirmacaoAno(''); setDialogTransmitirAberto(true); }}>
          Transmitir declaração anual
        </Button>
      </BarraAcoesFixaMobile>
      </>
      )}

      <Dialog open={dialogTransmitirAberto} onOpenChange={setDialogTransmitirAberto}>
        <DialogContent className="max-w-md md:max-w-[85%]">
          <DialogHeader>
            <DialogTitle>Transmitir declaração anual (DASN-SIMEI) -- ano {anoDasnSimei}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
              <AlertTriangle className="mr-1 inline h-4 w-4" /> Isso transmite a declaração anual oficial do MEI pra Receita Federal. Não há como desfazer.
              Confira os valores antes de prosseguir.
            </p>
            <div className="rounded-md border p-3 text-sm">
              <p>Receita comércio/indústria: {valorReceitaComercio}</p>
              <p>Receita serviço: {valorReceitaServico}</p>
              <p>Teve empregado: {indicadorEmpregado ? 'Sim' : 'Não'}</p>
            </div>
            <div>
              <Label htmlFor="confirmacao-ano">Digite o ano ({anoDasnSimei}) pra confirmar</Label>
              <Input id="confirmacao-ano" value={confirmacaoAno} onChange={(e) => setConfirmacaoAno(e.target.value)} className="w-32" />
            </div>
            <Button variant="destructive" disabled={confirmacaoAno !== anoDasnSimei || transmitindoDeclaracaoAnual} className="w-full" onClick={confirmarTransmissaoAnual}>
              {transmitindoDeclaracaoAnual ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Confirmar transmissão
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </LayoutPrincipal>
  );
}
