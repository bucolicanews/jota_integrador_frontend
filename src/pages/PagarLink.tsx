import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, CreditCard, Loader2, XCircle } from 'lucide-react';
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
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-8">
      <Card className="w-full max-w-lg">
        <CardContent className="p-6">
          <div className="mb-4 flex items-center gap-2">
            <CreditCard className="h-6 w-6 text-primary" />
            <h1 className="text-lg font-semibold">Pagamento</h1>
          </div>

          {carregando ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : erroCarregar ? (
            <p className="text-sm text-destructive">{erroCarregar}</p>
          ) : info.status === 'pago' ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <CheckCircle2 className="h-10 w-10 text-green-600" />
              <p className="font-medium">Este pagamento já foi confirmado.</p>
              <p className="text-sm text-muted-foreground">Você já pode fechar esta página.</p>
            </div>
          ) : info.status === 'cancelado' ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <XCircle className="h-10 w-10 text-destructive" />
              <p className="font-medium">Esta cobrança foi cancelada.</p>
              <p className="text-sm text-muted-foreground">Fale com quem te enviou este link se tiver dúvidas.</p>
            </div>
          ) : (
            <div className="space-y-1">
              <div className="rounded-md border bg-muted/30 p-3 text-sm">
                <p className="font-medium text-gray-900">{info.empresaNome}</p>
                <p className="text-muted-foreground">{info.descricao} -- parcela {info.numeroParcela}</p>
                <p className="mt-1 text-lg font-semibold">{fmt(info.valor)}</p>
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
        </CardContent>
      </Card>
    </div>
  );
}
