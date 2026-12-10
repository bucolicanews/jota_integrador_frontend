import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileCode, FileStack, FileUp, Loader2, Pencil, PlusCircle, Printer, Send, Trash2, UserPlus, XCircle } from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import FormCliente from '../components/clientes/FormCliente';
import SecaoLancamentosNfseEmitidas from '../components/empresas/SecaoLancamentosNfseEmitidas';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  listarNfseEmitidas,
  criarRascunhoNfse,
  editarRascunhoNfse,
  transmitirNfse,
  cancelarNfse,
  efetuarLancamentoNfse,
  preVisualizarImportacaoLoteNfse,
  confirmarImportacaoLoteNfse,
  obterUrlXmlNfseEmitida,
  excluirConciliacaoExternaNfse,
  listarSeriesNfse,
  listarServicosFiscais,
} from '../servicos/nfseEmitidas';
import { vincularNotaFiscalEmitida, criarContaReceber, buscarContaReceberPorNota } from '../servicos/contasAReceber';
import { listarClientes } from '../servicos/clientes';
import { listarPlanoContas } from '../servicos/planoContas';
import { obterEmpresa } from '../servicos/empresas';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import { showError, showSuccess } from '../utils/toast';

const formatarMoeda = (valor: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor ?? 0);
const formatarData = (iso: string) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR') : '—');
const formatarCompetencia = (iso: string) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR', { month: '2-digit', year: 'numeric' }) : '—');
const somenteDigitos = (valor: string) => (valor ?? '').replace(/\D/g, '');

const ROTULO_SITUACAO: Record<string, { texto: string; variante: 'success' | 'warning' | 'secondary' | 'destructive' }> = {
  rascunho: { texto: 'Rascunho (pendente)', variante: 'warning' },
  falha_transmissao: { texto: 'Falha na transmissão', variante: 'destructive' },
  emitida: { texto: 'Emitida', variante: 'success' },
  cancelada: { texto: 'Cancelada', variante: 'secondary' },
  substituida: { texto: 'Substituída', variante: 'secondary' },
  conciliada_externamente: { texto: 'Conciliada (portal)', variante: 'secondary' },
};

const ROTULO_REGIME_TRIBUTARIO: Record<string, string> = {
  simples_nacional: 'Simples Nacional',
  mei: 'MEI',
  lucro_presumido: 'Lucro Presumido',
  lucro_real: 'Lucro Real',
  lucro_arbitrado: 'Lucro Arbitrado',
};

const ROTULO_REGIME_ESPECIAL: Record<string, string> = {
  '0': 'Nenhum',
  '1': 'Ato Cooperado (Cooperativa)',
  '2': 'Estimativa',
  '3': 'Microempresa Municipal',
  '4': 'Notário ou Registrador',
  '5': 'Profissional Autônomo',
  '6': 'Sociedade de Profissionais',
  '9': 'Outros',
};

const ROTULO_TRIB_ISSQN: Record<string, string> = {
  '1': 'Operação tributável',
  '2': 'Imunidade',
  '3': 'Exportação de serviço',
  '4': 'Não incidência',
};

const ROTULO_RET_ISSQN: Record<string, string> = {
  '1': 'Não retido',
  '2': 'Retido pelo tomador',
  '3': 'Retido pelo intermediário',
};

function montarHtmlImpressao(nota: any, empresa: any, servicoFiscal: any, conta: any): string {
  const linha = (rotulo: string, valor: string) =>
    `<tr><td style="padding:1.5mm 2mm;border-bottom:1px solid #ddd;font-size:8.5pt;color:#666;width:42%">${rotulo}</td><td style="padding:1.5mm 2mm;border-bottom:1px solid #ddd;font-size:9.5pt;font-weight:bold">${valor || '—'}</td></tr>`;
  const secao = (titulo: string, linhasHtml: string) =>
    `<table style="width:100%;border-collapse:collapse;margin-bottom:4mm">
      <tr><td colspan="2" style="padding:2mm 0;border-bottom:2px solid #000;font-size:10pt;font-weight:bold;text-transform:uppercase">${titulo}</td></tr>
      ${linhasHtml}
    </table>`;

  const enderecoPrestador = [empresa?.inscricaoMunicipal ? `IM ${empresa.inscricaoMunicipal}` : null].filter(Boolean).join(' · ');
  const dadosPrestador = secao(
    'Prestador (empresa emissora)',
    [
      linha('Razão social', empresa?.razaoSocial),
      linha('CNPJ', empresa?.cnpj),
      linha('Inscrição Municipal', empresa?.inscricaoMunicipal),
      linha('Código do município (IBGE)', empresa?.codigoMunicipio),
      linha('Regime tributário', ROTULO_REGIME_TRIBUTARIO[empresa?.regimeTributario] ?? empresa?.regimeTributario),
      linha('Regime especial de tributação', ROTULO_REGIME_ESPECIAL[empresa?.regimeEspecialTributacao] ?? empresa?.regimeEspecialTributacao),
      enderecoPrestador ? linha('Observação', enderecoPrestador) : '',
    ].join(''),
  );

  const enderecoTomador = [nota.tomadorEndereco, nota.tomadorNumero, nota.tomadorComplemento].filter(Boolean).join(', ');
  const dadosTomador = secao(
    'Tomador do serviço',
    [
      linha('Nome', nota.tomadorNome),
      linha('CNPJ/CPF', nota.tomadorCnpj || nota.tomadorCpf),
      linha('E-mail', nota.tomadorEmail),
      linha('Endereço', enderecoTomador),
      linha('Bairro', nota.tomadorBairro),
      linha('Cidade/UF', [nota.tomadorCidade, nota.tomadorEstado].filter(Boolean).join(' - ')),
      linha('CEP', nota.tomadorCep),
    ].join(''),
  );

  const dadosServico = secao(
    'Serviço prestado',
    [
      linha('Série / Número DPS', `${nota.serie} / ${nota.numeroDps}`),
      linha('Competência', formatarCompetencia(nota.dataCompetencia)),
      linha('Código de tributação nacional (cTribNac)', nota.codigoTributacaoNacional),
      linha('Descrição do serviço', servicoFiscal?.descricao),
      linha('Tributação do ISSQN', ROTULO_TRIB_ISSQN[servicoFiscal?.tribIssqn] ?? servicoFiscal?.tribIssqn),
      linha('Retenção do ISSQN', ROTULO_RET_ISSQN[servicoFiscal?.tipoRetencaoIssqn] ?? servicoFiscal?.tipoRetencaoIssqn),
      linha('Alíquota ISS (parametrizada/informada)', servicoFiscal ? `${servicoFiscal.aliquotaIss}%` : null),
    ].join(''),
  );

  const dadosValores = secao(
    'Valores',
    [
      linha('Valor do serviço', formatarMoeda(nota.valorServico)),
      linha('ISS aproximado (calculado por nós -- confirmar cálculo no portal)', formatarMoeda(nota.valorIss)),
      nota.errosTransmissao ? linha('Erro na última tentativa de transmissão', JSON.stringify(nota.errosTransmissao)) : '',
    ].join(''),
  );

  let dadosPagamento = '';
  if (conta) {
    const totalParcelas = conta.parcelas?.length ?? 0;
    const linhasParcelas = (conta.parcelas ?? [])
      .map(
        (p: any) =>
          `<tr><td style="padding:1mm 2mm;border-bottom:1px solid #eee;font-size:8.5pt">${p.numeroParcela}</td><td style="padding:1mm 2mm;border-bottom:1px solid #eee;font-size:8.5pt">${formatarData(p.dataVencimento)}</td><td style="padding:1mm 2mm;border-bottom:1px solid #eee;font-size:8.5pt">${formatarMoeda(p.valorParcela)}</td><td style="padding:1mm 2mm;border-bottom:1px solid #eee;font-size:8.5pt">${p.status === 'paga' ? 'Pago' : p.status === 'cancelada' ? 'Cancelada' : 'Pendente'}</td></tr>`,
      )
      .join('');
    dadosPagamento = `<table style="width:100%;border-collapse:collapse;margin-bottom:4mm">
      <tr><td colspan="2" style="padding:2mm 0;border-bottom:2px solid #000;font-size:10pt;font-weight:bold;text-transform:uppercase">Lançamento / forma de pagamento (Contas a Receber)</td></tr>
      <tr><td colspan="2">
        ${linha('Descrição', conta.descricao)}
        ${linha('Forma', totalParcelas > 1 ? `Parcelado em ${totalParcelas}x` : 'Pagamento único')}
        ${linha('Status geral', conta.status === 'recebida' ? 'Totalmente recebido' : conta.status === 'parcial' ? 'Parcialmente recebido' : conta.status === 'cancelada' ? 'Cancelada' : 'Aberto (ainda não recebido)')}
      </td></tr>
      <tr><td colspan="2">
        <table style="width:100%;border-collapse:collapse;font-size:8.5pt;margin-top:2mm">
          <tr style="background:#f0f0f0"><td style="padding:1mm 2mm">Parcela</td><td style="padding:1mm 2mm">Vencimento</td><td style="padding:1mm 2mm">Valor</td><td style="padding:1mm 2mm">Status</td></tr>
          ${linhasParcelas}
        </table>
      </td></tr>
    </table>`;
  }

  return `<!DOCTYPE html><html><head><title>NFS-e pendente -- série ${nota.serie} nº ${nota.numeroDps}</title>
    <style>@page { size: A4 portrait; margin: 12mm; } body { font-family: Arial, sans-serif; margin: 0; color: #111; }
      .cabecalho { text-align: center; border-bottom: 2px solid #000; padding-bottom: 3mm; margin-bottom: 5mm; }
      .cabecalho h1 { font-size: 13pt; margin: 0 0 1mm; } .cabecalho p { font-size: 8pt; color: #666; margin: 0; }</style>
    </head><body>
      <div class="cabecalho">
        <h1>Dados completos para preenchimento manual no Portal Nacional NFS-e</h1>
        <p>Nota ainda não transmitida pelo sistema (${ROTULO_SITUACAO[nota.situacao]?.texto ?? nota.situacao}) -- gerado em ${new Date().toLocaleString('pt-BR')}</p>
      </div>
      ${dadosPrestador}${dadosServico}${dadosTomador}${dadosValores}${dadosPagamento}
    </body></html>`;
}

export default function NfseEmitidas() {
  const { empresaId } = useEmpresaAtiva();
  const [searchParams] = useSearchParams();
  const contaReceberId = searchParams.get('contaReceberId');

  const [notas, setNotas] = useState<any[]>([]);
  const [series, setSeries] = useState<any[]>([]);
  const [servicosFiscais, setServicosFiscais] = useState<any[]>([]);
  const [clientes, setClientes] = useState<any[]>([]);
  const [contasPlano, setContasPlano] = useState<any[]>([]);
  const [empresaDados, setEmpresaDados] = useState<any>(null);
  const [carregando, setCarregando] = useState(false);

  const [dialogFormAberto, setDialogFormAberto] = useState(Boolean(contaReceberId));
  const [notaEmEdicaoId, setNotaEmEdicaoId] = useState<string | null>(null);
  const [dialogNovoClienteAberto, setDialogNovoClienteAberto] = useState(false);
  const [salvandoForm, setSalvandoForm] = useState(false);
  const [form, setForm] = useState({
    serie: '',
    codigoTributacaoNacional: '',
    dataCompetencia: new Date().toISOString().slice(0, 10),
    valorServico: searchParams.get('valorServico') ?? '',
    tomadorClienteId: '',
    tomadorCnpj: '',
    tomadorCpf: '',
    tomadorNome: searchParams.get('clienteNome') ?? '',
    contaPatrimonialId: '',
    contaResultadoId: '',
    modoLancamento: 'unico' as 'unico' | 'parcelar' | 'repetir',
    quantidadeParcelas: '2',
    primeiroVencimento: new Date().toISOString().slice(0, 10),
    intervaloDias: '30',
  });

  const [notaParaCancelar, setNotaParaCancelar] = useState<any | null>(null);
  const [codigoMotivoCancelar, setCodigoMotivoCancelar] = useState<'1' | '2' | '9'>('1');
  const [motivoCancelar, setMotivoCancelar] = useState('');
  const [cancelando, setCancelando] = useState(false);
  const [transmitindoId, setTransmitindoId] = useState<string | null>(null);
  const [imprimindoId, setImprimindoId] = useState<string | null>(null);
  const [efetuandoLancamentoId, setEfetuandoLancamentoId] = useState<string | null>(null);
  const [notaParaEfetuarLancamento, setNotaParaEfetuarLancamento] = useState<any | null>(null);
  const [modoRecebimentoEfetuar, setModoRecebimentoEfetuar] = useState<'avista' | 'aprazo'>('aprazo');
  const [baixandoXmlId, setBaixandoXmlId] = useState<string | null>(null);
  const [notaParaExcluirConciliacao, setNotaParaExcluirConciliacao] = useState<any | null>(null);
  const [excluindoConciliacaoId, setExcluindoConciliacaoId] = useState<string | null>(null);

  const [loteDialogAberto, setLoteDialogAberto] = useState(false);
  const [xmlLote, setXmlLote] = useState('');
  const [nomeArquivoLote, setNomeArquivoLote] = useState('');
  const [itensPreviewLote, setItensPreviewLote] = useState<any[]>([]);
  const [paresEscolhidos, setParesEscolhidos] = useState<Record<string, string>>({});
  const [modosRecebimentoLote, setModosRecebimentoLote] = useState<Record<string, 'avista' | 'aprazo'>>({});
  const [carregandoPreviewLote, setCarregandoPreviewLote] = useState(false);
  const [confirmandoLote, setConfirmandoLote] = useState(false);

  const [itemParaCadastrar, setItemParaCadastrar] = useState<any | null>(null);
  const [novoRascunhoSerie, setNovoRascunhoSerie] = useState('');
  const [novoRascunhoServico, setNovoRascunhoServico] = useState('');
  const [cadastrandoRascunho, setCadastrandoRascunho] = useState(false);

  const [filtroCompetencia, setFiltroCompetencia] = useState('');
  const [filtroNumero, setFiltroNumero] = useState('');
  const [filtroCliente, setFiltroCliente] = useState('');
  const [aba, setAba] = useState<'rascunho' | 'emitidas' | 'canceladas'>('rascunho');
  const [configAberta, setConfigAberta] = useState(false);

  function carregar() {
    if (!empresaId) return;
    setCarregando(true);
    Promise.all([
      listarNfseEmitidas(empresaId),
      listarSeriesNfse(empresaId),
      listarServicosFiscais(empresaId),
      listarClientes(empresaId, true),
      listarPlanoContas(empresaId),
      obterEmpresa(empresaId),
    ])
      .then(([listaNotas, listaSeries, listaServicos, listaClientes, listaPlano, empresa]) => {
        setNotas(listaNotas);
        setSeries(listaSeries);
        setServicosFiscais(listaServicos);
        setClientes(listaClientes);
        setContasPlano(listaPlano);
        setEmpresaDados(empresa);
        setForm((f) => ({ ...f, serie: f.serie || listaSeries[0]?.serie || '', codigoTributacaoNacional: f.codigoTributacaoNacional || listaServicos[0]?.codigoTributacaoNacional || '' }));
      })
      .catch((erro) => showError(erro.message))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, [empresaId]);

  const contasPatrimoniais = useMemo(() => contasPlano.filter((c: any) => c.contaAReceber && !c.sintetica), [contasPlano]);
  const contasResultado = useMemo(() => contasPlano.filter((c: any) => !c.sintetica && c.grupo === 'receita'), [contasPlano]);

  const clienteSugeridoPorDocumento = useMemo(() => {
    if (form.tomadorClienteId) return null;
    const digitos = somenteDigitos(form.tomadorCnpj || form.tomadorCpf);
    if (digitos.length < 11) return null;
    return clientes.find((c) => somenteDigitos(c.documento ?? '') === digitos) ?? null;
  }, [form.tomadorClienteId, form.tomadorCnpj, form.tomadorCpf, clientes]);

  const SITUACOES_POR_ABA: Record<'rascunho' | 'emitidas' | 'canceladas', string[]> = {
    rascunho: ['rascunho', 'falha_transmissao'],
    emitidas: ['emitida', 'conciliada_externamente'],
    canceladas: ['cancelada', 'substituida'],
  };

  const notasFiltradas = useMemo(() => {
    return notas.filter((n) => {
      if (!SITUACOES_POR_ABA[aba].includes(n.situacao)) return false;
      if (filtroCompetencia && !n.dataCompetencia?.startsWith(filtroCompetencia)) return false;
      if (filtroNumero && String(n.numeroDps) !== filtroNumero && !n.numeroNfse?.includes(filtroNumero)) return false;
      if (filtroCliente && !(n.tomadorNome ?? '').toLowerCase().includes(filtroCliente.toLowerCase())) return false;
      return true;
    });
  }, [notas, aba, filtroCompetencia, filtroNumero, filtroCliente]);

  const contagemPorAba = useMemo(() => {
    const contagem: Record<string, number> = { rascunho: 0, emitidas: 0, canceladas: 0 };
    for (const n of notas) {
      for (const chave of Object.keys(SITUACOES_POR_ABA) as Array<'rascunho' | 'emitidas' | 'canceladas'>) {
        if (SITUACOES_POR_ABA[chave].includes(n.situacao)) contagem[chave]++;
      }
    }
    return contagem;
  }, [notas]);

  function abrirCriacao() {
    setNotaEmEdicaoId(null);
    setForm((f) => ({
      ...f,
      tomadorClienteId: '',
      tomadorCnpj: '',
      tomadorCpf: '',
      tomadorNome: searchParams.get('clienteNome') ?? '',
      valorServico: searchParams.get('valorServico') ?? '',
      dataCompetencia: new Date().toISOString().slice(0, 10),
    }));
    setDialogFormAberto(true);
  }

  function abrirEdicao(nota: any) {
    setNotaEmEdicaoId(nota.id);
    setForm((f) => ({
      ...f,
      serie: nota.serie,
      codigoTributacaoNacional: nota.codigoTributacaoNacional,
      dataCompetencia: nota.dataCompetencia,
      valorServico: String(nota.valorServico),
      tomadorClienteId: nota.tomadorClienteId ?? '',
      tomadorCnpj: nota.tomadorClienteId ? '' : nota.tomadorCnpj ?? '',
      tomadorCpf: nota.tomadorClienteId ? '' : nota.tomadorCpf ?? '',
      tomadorNome: nota.tomadorClienteId ? '' : nota.tomadorNome ?? '',
    }));
    setDialogFormAberto(true);
  }

  async function aoSalvarRascunho() {
    if (!empresaId) return;
    if ((!notaEmEdicaoId && !form.serie) || !form.codigoTributacaoNacional || !form.valorServico) {
      showError('Preencha série, serviço fiscal e valor.');
      return;
    }
    const clienteSelecionado = clientes.find((c) => c.id === form.tomadorClienteId);
    const nomeTomador = clienteSelecionado ? clienteSelecionado.razaoSocial || clienteSelecionado.nome : form.tomadorNome;
    if (!nomeTomador && !form.tomadorCnpj && !form.tomadorCpf) {
      showError('Selecione um cliente cadastrado ou informe o tomador (nome/documento).');
      return;
    }

    setSalvandoForm(true);
    try {
      if (notaEmEdicaoId) {
        await editarRascunhoNfse(empresaId, notaEmEdicaoId, {
          codigoTributacaoNacional: form.codigoTributacaoNacional,
          dataCompetencia: form.dataCompetencia,
          valorServico: Number(form.valorServico),
          tomadorClienteId: form.tomadorClienteId || undefined,
          tomadorCnpj: form.tomadorClienteId ? null : form.tomadorCnpj || null,
          tomadorCpf: form.tomadorClienteId ? null : form.tomadorCpf || null,
          tomadorNome: form.tomadorClienteId ? null : form.tomadorNome || null,
        });
        showSuccess('Rascunho atualizado.');
        setDialogFormAberto(false);
        carregar();
        return;
      }

      let contaReceberIdFinal = contaReceberId;
      if (!contaReceberIdFinal) {
        if (!form.contaPatrimonialId || !form.contaResultadoId || !form.primeiroVencimento) {
          showError('Preencha conta patrimonial, conta de receita e vencimento do lançamento financeiro.');
          setSalvandoForm(false);
          return;
        }
        const servicoFiscalSelecionado = servicosFiscais.find((s) => s.codigoTributacaoNacional === form.codigoTributacaoNacional);
        const novaConta = await criarContaReceber(empresaId, {
          clienteId: form.tomadorClienteId || undefined,
          clienteNome: nomeTomador || 'Tomador ocasional',
          descricao: `NFS-e série ${form.serie} -- ${servicoFiscalSelecionado?.descricao ?? 'serviço prestado'}`,
          contaPatrimonialId: form.contaPatrimonialId,
          contaResultadoId: form.contaResultadoId,
          dataEmissao: form.dataCompetencia,
          modo: form.modoLancamento,
          valor: Number(form.valorServico),
          quantidadeParcelas: form.modoLancamento === 'unico' ? 1 : Number(form.quantidadeParcelas),
          primeiroVencimento: form.primeiroVencimento,
          intervaloDias: Number(form.intervaloDias),
        });
        contaReceberIdFinal = novaConta.id;
      }

      const nota = await criarRascunhoNfse(empresaId, {
        serie: form.serie,
        codigoTributacaoNacional: form.codigoTributacaoNacional,
        dataCompetencia: form.dataCompetencia,
        valorServico: Number(form.valorServico),
        tomadorClienteId: form.tomadorClienteId || undefined,
        tomadorCnpj: form.tomadorClienteId ? null : form.tomadorCnpj || null,
        tomadorCpf: form.tomadorClienteId ? null : form.tomadorCpf || null,
        tomadorNome: form.tomadorClienteId ? null : form.tomadorNome || null,
      });

      if (contaReceberIdFinal) {
        try {
          await vincularNotaFiscalEmitida(empresaId, contaReceberIdFinal, nota.id);
        } catch (erroVinculo: any) {
          showError(erroVinculo.message ?? 'Rascunho/lançamento criados, mas falhou ao vincular');
        }
      }
      showSuccess('Rascunho de NFS-e criado. Transmita quando o credenciamento estiver liberado.');
      setDialogFormAberto(false);
      carregar();
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível salvar o rascunho');
    } finally {
      setSalvandoForm(false);
    }
  }

  async function aoTransmitir(id: string) {
    if (!empresaId) return;
    setTransmitindoId(id);
    try {
      await transmitirNfse(empresaId, id);
      showSuccess('NFS-e transmitida com sucesso.');
      carregar();
    } catch (erro: any) {
      showError(erro.message ?? 'Falha ao transmitir -- veja os erros na nota');
      carregar();
    } finally {
      setTransmitindoId(null);
    }
  }

  async function confirmarEfetuarLancamento() {
    if (!empresaId || !notaParaEfetuarLancamento) return;
    const id = notaParaEfetuarLancamento.id;
    setEfetuandoLancamentoId(id);
    try {
      await efetuarLancamentoNfse(empresaId, id, modoRecebimentoEfetuar);
      showSuccess('Lançamento gerado.');
      setNotaParaEfetuarLancamento(null);
      setModoRecebimentoEfetuar('aprazo');
      carregar();
    } catch (erro: any) {
      showError(erro.message ?? 'Falha ao efetuar lançamento');
    } finally {
      setEfetuandoLancamentoId(null);
    }
  }

  async function baixarXmlNota(id: string) {
    if (!empresaId) return;
    setBaixandoXmlId(id);
    try {
      const { url } = await obterUrlXmlNfseEmitida(empresaId, id);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível abrir o XML');
    } finally {
      setBaixandoXmlId(null);
    }
  }

  async function confirmarExcluirConciliacao() {
    if (!empresaId || !notaParaExcluirConciliacao) return;
    const id = notaParaExcluirConciliacao.id;
    setExcluindoConciliacaoId(id);
    try {
      await excluirConciliacaoExternaNfse(empresaId, id);
      showSuccess('Importação excluída -- nota voltou pra rascunho.');
      setNotaParaExcluirConciliacao(null);
      carregar();
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível excluir a importação');
    } finally {
      setExcluindoConciliacaoId(null);
    }
  }

  function fecharDialogLote() {
    setLoteDialogAberto(false);
    setXmlLote('');
    setNomeArquivoLote('');
    setItensPreviewLote([]);
    setParesEscolhidos({});
    setModosRecebimentoLote({});
  }

  function aoSelecionarArquivoLote(e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    e.target.value = '';
    if (!arquivo || !empresaId) return;

    setNomeArquivoLote(arquivo.name);
    const leitor = new FileReader();
    leitor.onload = async () => {
      const conteudo = String(leitor.result ?? '');
      setXmlLote(conteudo);
      setCarregandoPreviewLote(true);
      try {
        const itens = await preVisualizarImportacaoLoteNfse(empresaId, conteudo);
        setItensPreviewLote(itens);
        const pares: Record<string, string> = {};
        for (const item of itens) {
          if (item.status === 'pareada' && item.notaIdSugerida) pares[item.numeroNfse] = item.notaIdSugerida;
        }
        setParesEscolhidos(pares);
        const modos: Record<string, 'avista' | 'aprazo'> = {};
        for (const item of itens) modos[item.numeroNfse] = 'aprazo';
        setModosRecebimentoLote(modos);
      } catch (erro: any) {
        showError(erro.message ?? 'Não foi possível ler o XML do lote');
        setNomeArquivoLote('');
      } finally {
        setCarregandoPreviewLote(false);
      }
    };
    leitor.readAsText(arquivo);
  }

  async function confirmarImportacaoLote() {
    if (!empresaId) return;
    const pares = Object.entries(paresEscolhidos)
      .filter(([, notaId]) => notaId)
      .map(([numeroNfse, notaId]) => ({ numeroNfse, notaId, modoRecebimento: modosRecebimentoLote[numeroNfse] ?? 'aprazo' }));
    if (pares.length === 0) {
      showError('Selecione pelo menos uma nota do XML pra parear com um rascunho.');
      return;
    }
    setConfirmandoLote(true);
    try {
      const resultado = await confirmarImportacaoLoteNfse(empresaId, xmlLote, pares);
      if (resultado.erros?.length) {
        showError(`${resultado.confirmados} confirmada(s), ${resultado.erros.length} com erro: ${resultado.erros.map((e: any) => `${e.numeroNfse} (${e.mensagem})`).join('; ')}`);
      } else {
        showSuccess(`${resultado.confirmados} nota(s) conciliada(s) com sucesso.`);
      }
      fecharDialogLote();
      carregar();
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível confirmar a importação');
    } finally {
      setConfirmandoLote(false);
    }
  }

  function abrirCadastroRascunho(item: any) {
    setItemParaCadastrar(item);
    setNovoRascunhoSerie(series[0]?.serie ?? '');
    setNovoRascunhoServico(servicosFiscais[0]?.codigoTributacaoNacional ?? '');
  }

  async function confirmarCadastroRascunho() {
    if (!empresaId || !itemParaCadastrar) return;
    if (!novoRascunhoSerie || !novoRascunhoServico) {
      showError('Selecione série e serviço fiscal.');
      return;
    }
    setCadastrandoRascunho(true);
    try {
      const novaNota = await criarRascunhoNfse(empresaId, {
        serie: novoRascunhoSerie,
        codigoTributacaoNacional: novoRascunhoServico,
        dataCompetencia: itemParaCadastrar.competencia,
        valorServico: itemParaCadastrar.valorServico,
        tomadorCnpj: itemParaCadastrar.tomadorCnpj,
        tomadorCpf: itemParaCadastrar.tomadorCpf,
        tomadorNome: itemParaCadastrar.tomadorNome,
      });
      setNotas((prev) => [novaNota, ...prev]);
      setParesEscolhidos((p) => ({ ...p, [itemParaCadastrar.numeroNfse]: novaNota.id }));
      showSuccess('Rascunho criado e pareado com esta nota.');
      setItemParaCadastrar(null);
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível criar o rascunho');
    } finally {
      setCadastrandoRascunho(false);
    }
  }

  async function confirmarCancelamento() {
    if (!empresaId || !notaParaCancelar) return;
    if (motivoCancelar.trim().length < 5) {
      showError('Descreva o motivo (mínimo 5 caracteres).');
      return;
    }
    setCancelando(true);
    try {
      await cancelarNfse(empresaId, notaParaCancelar.id, codigoMotivoCancelar, motivoCancelar);
      showSuccess('NFS-e cancelada.');
      setNotaParaCancelar(null);
      setMotivoCancelar('');
      carregar();
    } catch (erro: any) {
      showError(erro.message ?? 'Não foi possível cancelar a NFS-e');
    } finally {
      setCancelando(false);
    }
  }

  async function aoImprimir(nota: any) {
    if (!empresaId) return;
    setImprimindoId(nota.id);
    try {
      const servicoFiscal = servicosFiscais.find((s) => s.codigoTributacaoNacional === nota.codigoTributacaoNacional) ?? null;
      let conta: any = null;
      try {
        const contasVinculadas = await buscarContaReceberPorNota(empresaId, nota.id);
        conta = contasVinculadas[0] ?? null;
      } catch {
        // sem conta vinculada ou falha na busca -- imprime sem a seção de pagamento, não é bloqueante
      }

      const janela = window.open('', '_blank', 'width=900,height=700');
      if (!janela) {
        showError('Popup bloqueado! Permita popups para imprimir.');
        return;
      }
      janela.document.write(montarHtmlImpressao(nota, empresaDados, servicoFiscal, conta));
      janela.document.close();
      setTimeout(() => {
        try {
          janela.focus();
          janela.print();
        } catch {
          // impressão cancelada pelo usuário -- não é erro
        }
      }, 500);
    } finally {
      setImprimindoId(null);
    }
  }

  if (!empresaId) return null;

  return (
    <LayoutPrincipal>
      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="flex items-center text-2xl font-bold md:text-3xl">
          <FileStack className="mr-2 h-6 w-6" /> Emissão de NFS-e
        </h1>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Button variant="outline" onClick={() => setLoteDialogAberto(true)} className="w-full sm:w-auto">
            <FileUp className="mr-2 h-4 w-4" /> Importar lote (XML da nota)
          </Button>
          <Button onClick={abrirCriacao} className="w-full sm:w-auto">
            <PlusCircle className="mr-2 h-4 w-4" /> Gerar nota
          </Button>
        </div>
      </div>

      <p className="mb-4 text-sm text-muted-foreground">
        Toda nota é criada primeiro como rascunho (sem chave de acesso). Transmitir ao governo é sempre uma ação manual separada --
        enquanto o credenciamento não libera, use "Imprimir" pra orientar o preenchimento manual no Portal Nacional NFS-e.
      </p>

      <Card className="mb-4">
        <CardContent className="space-y-3 p-4">
          <Button type="button" variant="link" className="h-auto p-0" onClick={() => setConfigAberta((a) => !a)}>
            {configAberta ? 'Ocultar' : 'Configurar'} contas do lançamento automático
          </Button>
          {configAberta && (
            <div className="rounded-md border p-4">
              <SecaoLancamentosNfseEmitidas empresaId={empresaId} />
            </div>
          )}
        </CardContent>
      </Card>

      <Tabs value={aba} onValueChange={(v) => setAba(v as 'rascunho' | 'emitidas' | 'canceladas')} className="mb-4">
        <TabsList className="flex h-auto w-full flex-col items-center gap-1.5 sm:flex-row sm:flex-wrap sm:justify-start">
          <TabsTrigger value="rascunho" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
            Rascunho ({contagemPorAba.rascunho})
          </TabsTrigger>
          <TabsTrigger value="emitidas" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
            Emitidas ({contagemPorAba.emitidas})
          </TabsTrigger>
          <TabsTrigger value="canceladas" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
            Canceladas ({contagemPorAba.canceladas})
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="mb-4 flex flex-wrap items-end gap-2">
        <div>
          <Label className="text-xs">Competência</Label>
          <Input type="month" value={filtroCompetencia} onChange={(e) => setFiltroCompetencia(e.target.value)} className="h-9 w-36" />
        </div>
        <div>
          <Label className="text-xs">Número</Label>
          <Input value={filtroNumero} onChange={(e) => setFiltroNumero(e.target.value)} className="h-9 w-32" />
        </div>
        <div>
          <Label className="text-xs">Cliente</Label>
          <Input value={filtroCliente} onChange={(e) => setFiltroCliente(e.target.value)} className="h-9 w-48" />
        </div>
      </div>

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
                    <TableHead>Série/Número</TableHead>
                    <TableHead>Competência</TableHead>
                    <TableHead>Tomador</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                    <TableHead>Situação</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {notasFiltradas.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                        Nenhuma NFS-e encontrada.
                      </TableCell>
                    </TableRow>
                  ) : (
                    notasFiltradas.map((n) => (
                      <TableRow key={n.id}>
                        <TableCell className="font-medium">
                          {n.serie}/{n.numeroDps}
                          {n.numeroNfse && <span className="ml-1 text-xs text-muted-foreground">(NFS-e {n.numeroNfse})</span>}
                        </TableCell>
                        <TableCell className="text-xs">{formatarCompetencia(n.dataCompetencia)}</TableCell>
                        <TableCell className="text-sm">{n.tomadorNome || n.tomadorCnpj || n.tomadorCpf || '—'}</TableCell>
                        <TableCell className="text-right font-mono text-sm">{formatarMoeda(n.valorServico)}</TableCell>
                        <TableCell>
                          <Badge variant={ROTULO_SITUACAO[n.situacao]?.variante ?? 'secondary'}>{ROTULO_SITUACAO[n.situacao]?.texto ?? n.situacao}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            {(n.situacao === 'rascunho' || n.situacao === 'falha_transmissao') && (
                              <>
                                <Button size="sm" variant="outline" className="h-8" onClick={() => abrirEdicao(n)} title="Editar rascunho (antes de transmitir)">
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button size="sm" variant="outline" className="h-8" onClick={() => aoImprimir(n)} disabled={imprimindoId === n.id} title="Imprimir dados pra preenchimento manual">
                                  {imprimindoId === n.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5" />}
                                </Button>
                                <Button size="sm" variant="default" className="h-8" onClick={() => aoTransmitir(n.id)} disabled={transmitindoId === n.id} title="Transmitir ao ADN">
                                  {transmitindoId === n.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                                </Button>
                              </>
                            )}
                            {(n.situacao === 'emitida' || n.situacao === 'conciliada_externamente') && (
                              <>
                                {n.situacaoLancamento === 'com_lancamento' ? (
                                  <Badge variant="secondary">Lançamento feito</Badge>
                                ) : (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-8"
                                    onClick={() => {
                                      setNotaParaEfetuarLancamento(n);
                                      setModoRecebimentoEfetuar('aprazo');
                                    }}
                                    disabled={efetuandoLancamentoId === n.id}
                                  >
                                    {efetuandoLancamentoId === n.id && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />}
                                    Efetuar lançamento
                                  </Button>
                                )}
                              </>
                            )}
                            {n.situacao === 'emitida' && (
                              <Button size="sm" variant="destructive" className="h-8" onClick={() => setNotaParaCancelar(n)} title="Cancelar">
                                <XCircle className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            {n.xmlNfseRef && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8"
                                onClick={() => baixarXmlNota(n.id)}
                                disabled={baixandoXmlId === n.id}
                                title="Ver/baixar XML importado"
                              >
                                {baixandoXmlId === n.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileCode className="h-3.5 w-3.5" />}
                              </Button>
                            )}
                            {n.situacao === 'conciliada_externamente' && (
                              <Button
                                size="sm"
                                variant="destructive"
                                className="h-8"
                                onClick={() => setNotaParaExcluirConciliacao(n)}
                                title="Excluir importação (desfaz lançamento e volta pra rascunho)"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogFormAberto} onOpenChange={setDialogFormAberto}>
        <DialogContent className="max-w-md md:max-w-[80%]">
          <DialogHeader>
            <DialogTitle>{notaEmEdicaoId ? 'Editar rascunho (NFS-e)' : 'Gerar nota (NFS-e)'}</DialogTitle>
            <DialogDescription>
              {notaEmEdicaoId
                ? 'Só é possível editar antes de transmitir ao governo -- série e número não mudam.'
                : 'Cria só o rascunho -- transmitir ao governo é uma ação separada, depois.'}
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Série *</Label>
                {notaEmEdicaoId ? (
                  <Input value={form.serie} disabled />
                ) : (
                  <select value={form.serie} onChange={(e) => setForm((f) => ({ ...f, serie: e.target.value }))} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                    <option value="">Selecione...</option>
                    {series.map((s) => (
                      <option key={s.id} value={s.serie}>
                        {s.serie}
                      </option>
                    ))}
                  </select>
                )}
                {!notaEmEdicaoId && series.length === 0 && <p className="text-xs text-destructive">Nenhuma série cadastrada ainda.</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Serviço fiscal *</Label>
                <select
                  value={form.codigoTributacaoNacional}
                  onChange={(e) => setForm((f) => ({ ...f, codigoTributacaoNacional: e.target.value }))}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">Selecione...</option>
                  {servicosFiscais.map((s) => (
                    <option key={s.id} value={s.codigoTributacaoNacional}>
                      {s.codigoTributacaoNacional} — {s.descricao} ({s.aliquotaIss}%)
                    </option>
                  ))}
                </select>
                {servicosFiscais.length === 0 && <p className="text-xs text-destructive">Nenhum serviço fiscal cadastrado ainda.</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Competência *</Label>
                <Input type="date" value={form.dataCompetencia} onChange={(e) => setForm((f) => ({ ...f, dataCompetencia: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Valor do serviço *</Label>
                <Input type="number" step="0.01" min="0.01" value={form.valorServico} onChange={(e) => setForm((f) => ({ ...f, valorServico: e.target.value }))} />
              </div>
            </div>

            <div className="space-y-2 rounded-md border p-3">
              <div className="flex items-center justify-between">
                <Label>Tomador</Label>
                <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs" onClick={() => setDialogNovoClienteAberto(true)}>
                  <UserPlus className="h-3.5 w-3.5" /> Cadastrar tomador
                </Button>
              </div>
              <select
                value={form.tomadorClienteId}
                onChange={(e) => setForm((f) => ({ ...f, tomadorClienteId: e.target.value }))}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Tomador ocasional (digitar abaixo, sem cadastro)</option>
                {clientes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.razaoSocial || c.nome} {c.documento ? `— ${c.documento}` : ''}
                  </option>
                ))}
              </select>

              {!form.tomadorClienteId && (
                <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>CNPJ</Label>
                    <Input value={form.tomadorCnpj} onChange={(e) => setForm((f) => ({ ...f, tomadorCnpj: e.target.value, tomadorCpf: '' }))} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>CPF</Label>
                    <Input value={form.tomadorCpf} onChange={(e) => setForm((f) => ({ ...f, tomadorCpf: e.target.value, tomadorCnpj: '' }))} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Nome</Label>
                    <Input value={form.tomadorNome} onChange={(e) => setForm((f) => ({ ...f, tomadorNome: e.target.value }))} />
                  </div>
                  {clienteSugeridoPorDocumento && (
                    <div className="col-span-full">
                      <button
                        type="button"
                        className="text-xs text-primary underline"
                        onClick={() => setForm((f) => ({ ...f, tomadorClienteId: clienteSugeridoPorDocumento.id, tomadorCnpj: '', tomadorCpf: '', tomadorNome: '' }))}
                      >
                        Cliente encontrado no cadastro: {clienteSugeridoPorDocumento.razaoSocial || clienteSugeridoPorDocumento.nome} — usar cadastro?
                      </button>
                    </div>
                  )}
                </div>
              )}
              {form.tomadorClienteId && (
                <p className="text-xs text-muted-foreground">CNPJ/CPF, nome e endereço serão preenchidos automaticamente a partir do cadastro de Clientes.</p>
              )}
            </div>

            {!contaReceberId && !notaEmEdicaoId && (
              <div className="space-y-3 rounded-md border p-3">
                <Label>Lançamento financeiro (gera a Conta a Receber)</Label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Conta patrimonial (Ativo) *</Label>
                    <select
                      value={form.contaPatrimonialId}
                      onChange={(e) => setForm((f) => ({ ...f, contaPatrimonialId: e.target.value }))}
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="">Selecione...</option>
                      {contasPatrimoniais.map((c: any) => (
                        <option key={c.id} value={c.id}>
                          {c.codigo} — {c.nome}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Conta de receita (Resultado) *</Label>
                    <select
                      value={form.contaResultadoId}
                      onChange={(e) => setForm((f) => ({ ...f, contaResultadoId: e.target.value }))}
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="">Selecione...</option>
                      {contasResultado.map((c: any) => (
                        <option key={c.id} value={c.id}>
                          {c.codigo} — {c.nome}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-1">
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input type="radio" checked={form.modoLancamento === 'unico'} onChange={() => setForm((f) => ({ ...f, modoLancamento: 'unico' }))} /> À vista (único)
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input type="radio" checked={form.modoLancamento === 'parcelar'} onChange={() => setForm((f) => ({ ...f, modoLancamento: 'parcelar' }))} /> Parcelado
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input type="radio" checked={form.modoLancamento === 'repetir'} onChange={() => setForm((f) => ({ ...f, modoLancamento: 'repetir' }))} /> Repetir valor
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>{form.modoLancamento === 'unico' ? 'Vencimento *' : '1º vencimento *'}</Label>
                    <Input type="date" value={form.primeiroVencimento} onChange={(e) => setForm((f) => ({ ...f, primeiroVencimento: e.target.value }))} />
                  </div>
                  {form.modoLancamento !== 'unico' && (
                    <>
                      <div className="space-y-1.5">
                        <Label>Nº de parcelas *</Label>
                        <Input type="number" min="2" max="360" value={form.quantidadeParcelas} onChange={(e) => setForm((f) => ({ ...f, quantidadeParcelas: e.target.value }))} />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Intervalo (dias) *</Label>
                        <Input type="number" min="1" max="365" value={form.intervaloDias} onChange={(e) => setForm((f) => ({ ...f, intervaloDias: e.target.value }))} />
                      </div>
                    </>
                  )}
                </div>
                {contasPatrimoniais.length === 0 && <p className="text-xs text-destructive">Marque ao menos uma conta como "Conta a Receber" no Plano de Contas antes.</p>}
              </div>
            )}
          </div>
          <Button className="w-full" onClick={aoSalvarRascunho} disabled={salvandoForm}>
            {salvandoForm && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {notaEmEdicaoId ? 'Salvar alterações' : 'Criar rascunho'}
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogNovoClienteAberto} onOpenChange={setDialogNovoClienteAberto}>
        <DialogContent className="max-w-md md:max-w-[70%]">
          <DialogHeader>
            <DialogTitle>Cadastrar tomador</DialogTitle>
            <DialogDescription>Salva em Clientes e já seleciona como tomador desta nota.</DialogDescription>
          </DialogHeader>
          <FormCliente
            empresaId={empresaId}
            onSaveComplete={(clienteSalvo) => {
              setDialogNovoClienteAberto(false);
              if (clienteSalvo) {
                setClientes((prev) => [...prev, clienteSalvo]);
                setForm((f) => ({ ...f, tomadorClienteId: clienteSalvo.id, tomadorCnpj: '', tomadorCpf: '', tomadorNome: '' }));
              }
            }}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={loteDialogAberto} onOpenChange={(o) => !o && fecharDialogLote()}>
        <DialogContent className="max-w-md md:max-w-[85%]">
          <DialogHeader>
            <DialogTitle>Importar lote de notas emitidas fora do sistema</DialogTitle>
            <DialogDescription>
              Use quando a empresa já emitiu essas NFS-e direto no portal da prefeitura (ou no Portal Nacional), sem usar o botão
              "Transmitir" por aqui. Importe o arquivo XML exportado -- o sistema sugere qual rascunho cada nota corresponde pelo
              valor e competência.
            </DialogDescription>
          </DialogHeader>

          {itensPreviewLote.length === 0 ? (
            <div className="space-y-3">
              <input id="arquivo-lote-nfse" type="file" accept=".xml" className="hidden" onChange={aoSelecionarArquivoLote} />
              <label htmlFor="arquivo-lote-nfse">
                <Button type="button" className="w-full" disabled={carregandoPreviewLote} asChild>
                  <span>
                    {carregandoPreviewLote ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileUp className="mr-2 h-4 w-4" />}
                    {carregandoPreviewLote ? 'Lendo arquivo...' : 'Importar arquivo XML'}
                  </span>
                </Button>
              </label>
              {nomeArquivoLote && <p className="text-xs text-muted-foreground">{nomeArquivoLote}</p>}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="max-h-[55vh] overflow-y-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Número (XML)</TableHead>
                      <TableHead>Competência</TableHead>
                      <TableHead className="text-right">Valor</TableHead>
                      <TableHead>Tomador</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Recebimento</TableHead>
                      <TableHead>Rascunho a conciliar</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {itensPreviewLote.map((item: any) => (
                      <TableRow key={item.numeroNfse}>
                        <TableCell className="text-sm">{item.numeroNfse}</TableCell>
                        <TableCell className="text-xs">{formatarCompetencia(item.competencia)}</TableCell>
                        <TableCell className="text-right font-mono text-sm">{formatarMoeda(item.valorServico)}</TableCell>
                        <TableCell className="text-sm">{item.tomadorNome || '—'}</TableCell>
                        <TableCell>
                          <Badge
                            variant={item.status === 'pareada' ? 'success' : item.status === 'ambigua' ? 'warning' : 'secondary'}
                          >
                            {item.status === 'pareada' ? 'Pareada' : item.status === 'ambigua' ? 'Ambígua' : 'Sem correspondência'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <select
                            value={modosRecebimentoLote[item.numeroNfse] ?? 'aprazo'}
                            onChange={(e) => setModosRecebimentoLote((m) => ({ ...m, [item.numeroNfse]: e.target.value as 'avista' | 'aprazo' }))}
                            className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                          >
                            <option value="aprazo">A prazo</option>
                            <option value="avista">À vista</option>
                          </select>
                        </TableCell>
                        <TableCell>
                          <select
                            value={paresEscolhidos[item.numeroNfse] ?? ''}
                            onChange={(e) => setParesEscolhidos((p) => ({ ...p, [item.numeroNfse]: e.target.value }))}
                            className="h-9 w-full max-w-[220px] rounded-md border border-input bg-background px-2 text-xs"
                          >
                            <option value="">Pular este item</option>
                            {notas
                              .filter((n) => n.situacao === 'rascunho' || n.situacao === 'falha_transmissao')
                              .map((n) => (
                                <option key={n.id} value={n.id}>
                                  {n.serie}/{n.numeroDps} -- {formatarMoeda(n.valorServico)} -- {formatarCompetencia(n.dataCompetencia)}
                                </option>
                              ))}
                          </select>
                          {!paresEscolhidos[item.numeroNfse] && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="mt-1 h-7 px-2 text-xs"
                              onClick={() => abrirCadastroRascunho(item)}
                            >
                              <PlusCircle className="mr-1 h-3 w-3" /> Cadastrar rascunho
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <Button className="w-full" onClick={confirmarImportacaoLote} disabled={confirmandoLote}>
                {confirmandoLote && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Confirmar importação
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={notaParaEfetuarLancamento !== null} onOpenChange={(o) => !o && setNotaParaEfetuarLancamento(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              Efetuar lançamento -- {notaParaEfetuarLancamento?.serie}/{notaParaEfetuarLancamento?.numeroDps}
            </DialogTitle>
            <DialogDescription>Essa NFS-e já foi recebida à vista, ou vai ficar em aberto (a prazo) em Contas a Receber?</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="radio" checked={modoRecebimentoEfetuar === 'aprazo'} onChange={() => setModoRecebimentoEfetuar('aprazo')} />
              A prazo -- gera Contas a Receber
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="radio" checked={modoRecebimentoEfetuar === 'avista'} onChange={() => setModoRecebimentoEfetuar('avista')} />
              À vista -- lança direto na conta caixa/banco configurada
            </label>
          </div>
          <Button className="w-full" onClick={confirmarEfetuarLancamento} disabled={efetuandoLancamentoId === notaParaEfetuarLancamento?.id}>
            {efetuandoLancamentoId === notaParaEfetuarLancamento?.id && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Confirmar
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={itemParaCadastrar !== null} onOpenChange={(o) => !o && setItemParaCadastrar(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Cadastrar rascunho -- nota {itemParaCadastrar?.numeroNfse} do XML</DialogTitle>
            <DialogDescription>
              Nenhum rascunho existente bate com essa nota do arquivo. Cria um rascunho novo já com os dados do XML e pareia com ele.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <Label className="text-xs">Valor</Label>
                <p className="font-mono">{itemParaCadastrar && formatarMoeda(itemParaCadastrar.valorServico)}</p>
              </div>
              <div>
                <Label className="text-xs">Competência</Label>
                <p>{itemParaCadastrar && formatarCompetencia(itemParaCadastrar.competencia)}</p>
              </div>
              <div className="col-span-2">
                <Label className="text-xs">Tomador</Label>
                <p>{itemParaCadastrar?.tomadorNome || itemParaCadastrar?.tomadorCnpj || itemParaCadastrar?.tomadorCpf || '—'}</p>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Série *</Label>
              <select
                value={novoRascunhoSerie}
                onChange={(e) => setNovoRascunhoSerie(e.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Selecione...</option>
                {series.map((s) => (
                  <option key={s.id} value={s.serie}>
                    {s.serie}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Serviço fiscal *</Label>
              <select
                value={novoRascunhoServico}
                onChange={(e) => setNovoRascunhoServico(e.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Selecione...</option>
                {servicosFiscais.map((s) => (
                  <option key={s.id} value={s.codigoTributacaoNacional}>
                    {s.codigoTributacaoNacional} — {s.descricao} ({s.aliquotaIss}%)
                  </option>
                ))}
              </select>
            </div>
          </div>
          <Button className="w-full" onClick={confirmarCadastroRascunho} disabled={cadastrandoRascunho}>
            {cadastrandoRascunho && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Criar rascunho e parear
          </Button>
        </DialogContent>
      </Dialog>

      <AlertDialog open={notaParaExcluirConciliacao !== null} onOpenChange={(o) => !o && setNotaParaExcluirConciliacao(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Excluir importação -- {notaParaExcluirConciliacao?.serie}/{notaParaExcluirConciliacao?.numeroDps}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Desfaz a conciliação externa: estorna o lançamento/conta a receber gerado (se houver) e volta a nota pra "Rascunho",
              liberando pra reimportar. Não é possível se já houve recebimento registrado nessa conta.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarExcluirConciliacao} disabled={excluindoConciliacaoId === notaParaExcluirConciliacao?.id}>
              {excluindoConciliacaoId === notaParaExcluirConciliacao?.id ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirmar exclusão'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={notaParaCancelar !== null} onOpenChange={(o) => !o && setNotaParaCancelar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar NFS-e {notaParaCancelar?.serie}/{notaParaCancelar?.numeroDps}?</AlertDialogTitle>
            <AlertDialogDescription>Essa ação gera um evento de cancelamento no ADN -- não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Motivo</Label>
              <select
                value={codigoMotivoCancelar}
                onChange={(e) => setCodigoMotivoCancelar(e.target.value as '1' | '2' | '9')}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="1">Erro na emissão</option>
                <option value="2">Serviço não prestado</option>
                <option value="9">Outros</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Descrição *</Label>
              <Input value={motivoCancelar} onChange={(e) => setMotivoCancelar(e.target.value)} placeholder="Descreva o motivo (mín. 5 caracteres)" />
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarCancelamento} disabled={cancelando}>
              {cancelando ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirmar cancelamento'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </LayoutPrincipal>
  );
}
