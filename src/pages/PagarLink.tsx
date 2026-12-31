import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, CreditCard, Loader2, ShieldCheck, XCircle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import FormularioCheckoutPagbank from '../components/pagbank/FormularioCheckoutPagbank';
import { obterLinkPagamentoPublico, efetivarPagamentoLinkPublico, obterChavePublicaCartaoPublico } from '../servicos/pagamentoPublico';

const fmt = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

/**
 * Rota PÚBLICA, fora de RotaProtegida/RotaPublica -- cliente final escolhe o método de
 * pagamento (PIX ou cartão) e paga sem login. Antes disso o "link" compartilhado era o
 * próprio código PIX "copia e cola" (confuso -- parecia URL e não era, usuário real
 * colou no navegador). Agora é uma página de verdade: mostra a fatura, cliente escolhe
 * o método aqui (EfetivarPagamentoLinkPublicoUseCase cria a ordem PagBank só nesse
 * momento, nunca antes).
 *
 * Layout inspirado nas telas públicas de pagamento do jotaCaixa (card centralizado,
 * fundo com gradiente suave, ícone de estado grande) -- adaptado pros tokens de cor
 * (--primary etc.) deste projeto em vez de cores fixas, e com mais respiro no mobile.
 */
export default function PagarLink() {
  const { token } = useParams();
  const [info, setInfo] = useState<any | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erroCarregar, setErroCarregar] = useState<string | null>(null);

  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState<any | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  function carregar() {
    if (!token) return;
    obterLinkPagamentoPublico(token)
      .then(setInfo)
      .catch((e) => setErroCarregar(e.message ?? 'Link de pagamento não encontrado'))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, [token]);

  async function aoConfirmar(dados: any) {
    setErro(null);
    setEnviando(true);
    try {
      const resposta = await efetivarPagamentoLinkPublico(token!, {
        metodo: dados.metodo,
        cardEncrypted: dados.cardEncrypted,
        installments: dados.installments,
      });
      setResultado(resposta);
      if (!resposta.pixCode) carregar(); // cartão aprovado na hora -- recarrega pra refletir status 'pago'
    } catch (e: any) {
      setErro(e.message ?? 'Não foi possível processar o pagamento');
    } finally {
      setEnviando(false);
    }
  }

  async function verificarPix() {
    const atualizado = await obterLinkPagamentoPublico(token!);
    setInfo(atualizado);
    return atualizado.status === 'pago';
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-primary/10 via-background to-background px-4 py-10">
      <Card className="w-full max-w-md overflow-hidden rounded-2xl shadow-lg sm:max-w-lg">
        <CardContent className="space-y-5 p-5 sm:p-8">
          <div className="flex flex-col items-center gap-2 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <CreditCard className="h-6 w-6 text-primary" />
            </div>
            <h1 className="text-xl font-bold sm:text-2xl">Pagamento</h1>
            {!carregando && !erroCarregar && info?.empresaNome && (
              <p className="text-sm text-muted-foreground">{info.empresaNome}</p>
            )}
          </div>

          {carregando ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Carregando informações do pagamento...</p>
            </div>
          ) : erroCarregar ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <XCircle className="h-12 w-12 text-destructive" />
              <p className="font-medium">Link de pagamento não encontrado.</p>
              <p className="text-sm text-muted-foreground">{erroCarregar}</p>
            </div>
          ) : info.status === 'pago' ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
                <CheckCircle2 className="h-9 w-9 text-green-600" />
              </div>
              <p className="text-lg font-semibold text-green-700">Pagamento confirmado!</p>
              <p className="text-2xl font-bold">{fmt(info.valor)}</p>
              <p className="text-sm text-muted-foreground">Você já pode fechar esta página.</p>
            </div>
          ) : info.status === 'cancelado' ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
                <XCircle className="h-9 w-9 text-destructive" />
              </div>
              <p className="text-lg font-semibold text-destructive">Esta cobrança foi cancelada.</p>
              <p className="text-sm text-muted-foreground">Fale com quem te enviou este link se tiver dúvidas.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2 rounded-xl border border-primary/20 bg-primary/5 p-4 text-center">
                <p className="text-sm font-medium text-muted-foreground">{info.descricao} — parcela {info.numeroParcela}</p>
                <p className="text-3xl font-bold text-primary sm:text-4xl">{fmt(info.valor)}</p>
              </div>

              <FormularioCheckoutPagbank
                onConfirmar={aoConfirmar}
                onCancelar={() => {}}
                enviando={enviando}
                resultado={resultado}
                erro={erro}
                // Esconde o campo de e-mail -- EfetivarPagamentoLinkPublicoUseCase usa sempre o
                // e-mail do cliente já cadastrado na conta a receber, nunca o que vier daqui.
                emailFixo="cliente-do-link"
                obterChavePublica={obterChavePublicaCartaoPublico}
                onVerificarPix={verificarPix}
                rotuloConfirmarPix="Gerar PIX"
                rotuloConfirmarCartao="Pagar com cartão"
              />
            </div>
          )}

          <div className="flex items-center justify-center gap-1.5 border-t pt-4 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5" />
            Pagamento processado com segurança via PagBank
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
