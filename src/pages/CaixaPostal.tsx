import { useEffect, useState } from 'react';
import DOMPurify from 'dompurify';
import { Inbox, Loader2, MailSearch, RefreshCw } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import { consultarIndicadorMensagensNovas, listarMensagensCaixaPostal, marcarMensagemComoLida, obterDetalheMensagem, sincronizarCaixaPostal } from '../servicos/caixaPostal';
import { executarComAvisoDeCredito } from '../servicos/creditos';
import { showError } from '../utils/toast';

const formatarData = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');

export default function CaixaPostal() {
  const { empresaId, ehContador, ehPlataforma } = useEmpresaAtiva();
  // Custo em crédito só é mostrado pro contador/plataforma -- pro empresário é "operações
  // fiscais incluídas no plano" (docs/UX-UI.md), nunca granular por operação.
  const podeVerCredito = ehContador || ehPlataforma;
  const [mensagens, setMensagens] = useState<any[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [sincronizando, setSincronizando] = useState(false);
  const [consultandoIndicador, setConsultandoIndicador] = useState(false);
  const [mensagemCredito, setMensagemCredito] = useState<string | null>(null);
  const [mensagemSelecionada, setMensagemSelecionada] = useState<any | null>(null);
  const [conteudo, setConteudo] = useState<string | null>(null);
  const [carregandoConteudo, setCarregandoConteudo] = useState(false);

  function carregar() {
    if (!empresaId) return;
    setCarregando(true);
    listarMensagensCaixaPostal(empresaId)
      .then(setMensagens)
      .catch((erro) => showError(erro.message))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, [empresaId]);

  async function sincronizar() {
    if (!empresaId) return;
    setSincronizando(true);
    setMensagemCredito(null);
    try {
      const { gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => sincronizarCaixaPostal(empresaId));
      carregar();
      if (podeVerCredito) {
        setMensagemCredito(gasto > 0 ? `Consulta gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Consulta não gastou crédito. Saldo atual: ${saldo}.`);
      }
    } catch (erro: any) {
      showError(erro.message);
    } finally {
      setSincronizando(false);
    }
  }

  /** INNOVAMSG63 -- indicador rápido, não lista nem marca nada, só avisa se tem algo novo. */
  async function consultarIndicador() {
    if (!empresaId) return;
    setConsultandoIndicador(true);
    setMensagemCredito(null);
    try {
      const { resultado, gasto, saldo } = await executarComAvisoDeCredito(empresaId, () => consultarIndicadorMensagensNovas(empresaId));
      const textos: Record<string, string> = { nenhuma: 'Nenhuma mensagem nova.', uma: 'Uma mensagem nova.', varias: 'Várias mensagens novas.' };
      const base = textos[resultado.indicador] ?? 'Não foi possível determinar.';
      setMensagemCredito(podeVerCredito ? `${base} ${gasto > 0 ? `Gastou ${gasto} crédito(s). Saldo atual: ${saldo}.` : `Saldo atual: ${saldo}.`}` : base);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível consultar o indicador');
    } finally {
      setConsultandoIndicador(false);
    }
  }

  async function abrirMensagem(mensagem: any) {
    setMensagemSelecionada(mensagem);
    setConteudo(null);
    setCarregandoConteudo(true);
    try {
      const { resultado: resposta } = await executarComAvisoDeCredito(empresaId, () => obterDetalheMensagem(empresaId, mensagem.id));
      setConteudo(resposta.conteudo);
      if (mensagem.status === 'nao_lida') {
        await marcarMensagemComoLida(empresaId, mensagem.id);
        setMensagens((atual) => atual.map((m) => (m.id === mensagem.id ? { ...m, status: 'lida' } : m)));
      }
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível abrir a mensagem');
    } finally {
      setCarregandoConteudo(false);
    }
  }

  if (!empresaId) return null;

  const naoLidas = mensagens.filter((m) => m.status === 'nao_lida').length;
  // Conteúdo vem do SERPRO (Receita Federal) -- sempre sanitizado com DOMPurify antes de
  // renderizar, nunca HTML bruto direto no DOM (mesmo padrão já usado na tela legada).
  const conteudoSeguro = conteudo ? DOMPurify.sanitize(conteudo) : null;

  return (
    <LayoutPrincipal>
      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="flex items-center text-2xl font-bold md:text-3xl">
          <Inbox className="mr-2 h-6 w-6" /> Caixa Postal
          {naoLidas > 0 && <Badge variant="info" className="ml-3">{naoLidas} não lida{naoLidas > 1 ? 's' : ''}</Badge>}
        </h1>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Button variant="outline" onClick={consultarIndicador} disabled={consultandoIndicador} className="flex-1 sm:flex-none">
            {consultandoIndicador ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <MailSearch className="mr-2 h-4 w-4" />}
            Tem mensagem nova?
          </Button>
          <Button onClick={sincronizar} disabled={sincronizando} className="flex-1 sm:flex-none">
            <RefreshCw className={`mr-2 h-4 w-4 ${sincronizando ? 'animate-spin' : ''}`} /> Sincronizar com a Receita Federal
          </Button>
        </div>
      </div>
      {mensagemCredito && <p className="mb-4 text-sm font-medium text-muted-foreground">{mensagemCredito}</p>}

      <Card>
        <CardContent className="p-0">
          {carregando ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Assunto</TableHead>
                    <TableHead>Órgão</TableHead>
                    <TableHead className="w-[110px]">Recebida em</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mensagens.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} className="h-24 text-center text-muted-foreground">
                        Nenhuma mensagem ainda. Clique em "Sincronizar com a Receita Federal".
                      </TableCell>
                    </TableRow>
                  ) : (
                    mensagens.map((mensagem) => (
                      <TableRow key={mensagem.id} className="cursor-pointer" onClick={() => abrirMensagem(mensagem)}>
                        <TableCell className={mensagem.status === 'nao_lida' ? 'font-semibold' : 'font-medium'}>
                          {mensagem.status === 'nao_lida' && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-primary align-middle" />}
                          {mensagem.assunto}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{mensagem.orgao}</TableCell>
                        <TableCell className="text-xs">{formatarData(mensagem.dataRecebimento)}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={mensagemSelecionada !== null} onOpenChange={(open) => !open && setMensagemSelecionada(null)}>
        <DialogContent className="max-w-md md:max-w-[85%]">
          <DialogHeader>
            <p className="text-xs font-medium uppercase text-muted-foreground">{mensagemSelecionada?.orgao}</p>
            <DialogTitle>{mensagemSelecionada?.assunto}</DialogTitle>
            <p className="text-xs text-muted-foreground">{mensagemSelecionada && formatarData(mensagemSelecionada.dataRecebimento)}</p>
          </DialogHeader>
          {carregandoConteudo ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            conteudoSeguro && (
              <div className="max-h-[60vh] space-y-2 overflow-y-auto text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: conteudoSeguro }} />
            )
          )}
        </DialogContent>
      </Dialog>
    </LayoutPrincipal>
  );
}
