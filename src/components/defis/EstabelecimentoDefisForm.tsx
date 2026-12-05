import { useState } from 'react';
import { ChevronDown, ChevronUp, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import LinhasRepetiveisDefis from './LinhasRepetiveisDefis';

const CAMPOS_UF_MUNICIPIO_VALOR = [
  { chave: 'uf', label: 'UF', tipo: 'texto' as const, largura: 'w-full sm:w-16' },
  { chave: 'codMunicipio', label: 'Cód. município', tipo: 'texto' as const, largura: 'w-full sm:w-24' },
  { chave: 'valor', label: 'Valor', tipo: 'numero' as const },
];

const CAMPOS_BASICOS: Array<{ chave: string; label: string }> = [
  { chave: 'estoqueInicial', label: 'Estoque inicial' },
  { chave: 'estoqueFinal', label: 'Estoque final' },
  { chave: 'saldoCaixaInicial', label: 'Saldo caixa inicial' },
  { chave: 'saldoCaixaFinal', label: 'Saldo caixa final' },
  { chave: 'aquisicoesMercadoInterno', label: 'Aquisições mercado interno' },
  { chave: 'importacoes', label: 'Importações' },
  { chave: 'totalEntradasPorTransferencia', label: 'Entradas por transferência' },
  { chave: 'totalSaidasPorTransferencia', label: 'Saídas por transferência' },
  { chave: 'totalDevolucoesVendas', label: 'Devoluções de vendas' },
  { chave: 'totalEntradas', label: 'Total de entradas' },
  { chave: 'totalDevolucoesCompras', label: 'Devoluções de compras' },
  { chave: 'totalDespesas', label: 'Total de despesas' },
];

interface EstabelecimentoDefisFormProps {
  estabelecimento: Record<string, any>;
  onChange: (estabelecimento: Record<string, any>) => void;
  onRemover: () => void;
}

/**
 * Um estabelecimento da empresa (ME/EPP pode ter mais de um). Campos básicos ficam
 * sempre visíveis; "informação opcional" (8 arrays + 2 campos) fica escondida por
 * padrão -- a doc oficial é explícita que só se aplica em cenários raros (transferência
 * entre estabelecimentos do mesmo titular, revendedor ambulante, etc.), mostrar sempre
 * esconderia os campos que realmente importam no meio de ~20 campos quase nunca usados.
 */
export default function EstabelecimentoDefisForm({ estabelecimento, onChange, onRemover }: EstabelecimentoDefisFormProps) {
  const [opcionalAberto, setOpcionalAberto] = useState(false);
  const opcional = estabelecimento.informacaoOpcional ?? {};

  function setCampo(chave: string, valor: string) {
    onChange({ ...estabelecimento, [chave]: valor });
  }

  function setOpcional(chave: string, valor: any) {
    onChange({ ...estabelecimento, informacaoOpcional: { ...opcional, [chave]: valor } });
  }

  return (
    <div className="space-y-3 rounded-md border p-3">
      <div className="flex items-center justify-between">
        <div className="min-w-0 flex-1">
          <Label className="text-xs">CNPJ do estabelecimento</Label>
          <Input value={estabelecimento.cnpjCompleto ?? ''} onChange={(e) => setCampo('cnpjCompleto', e.target.value)} className="w-full sm:w-48" />
        </div>
        <Button type="button" size="icon" variant="ghost" onClick={onRemover}>
          <Trash2 className="h-4 w-4 text-destructive" />
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
        {CAMPOS_BASICOS.map((campo) => (
          <div key={campo.chave} className="min-w-0">
            <Label className="text-xs">{campo.label}</Label>
            <Input type="number" value={estabelecimento[campo.chave] ?? ''} onChange={(e) => setCampo(campo.chave, e.target.value)} />
          </div>
        ))}
      </div>

      <Button type="button" size="sm" variant="ghost" onClick={() => setOpcionalAberto((v) => !v)}>
        {opcionalAberto ? <ChevronUp className="mr-1 h-4 w-4" /> : <ChevronDown className="mr-1 h-4 w-4" />}
        Informação opcional (só em casos especiais -- transferência entre estabelecimentos, ambulante, produtor rural etc.)
      </Button>

      {opcionalAberto && (
        <div className="space-y-2 border-t pt-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Saída por transferência de mercadoria</Label>
              <Input type="number" value={opcional.saidaTransferenciaMercadoria ?? ''} onChange={(e) => setOpcional('saidaTransferenciaMercadoria', Number(e.target.value))} />
            </div>
            <div>
              <Label className="text-xs">Auto de infração pago</Label>
              <Input type="number" value={opcional.autoInfracaoPago ?? ''} onChange={(e) => setOpcional('autoInfracaoPago', Number(e.target.value))} />
            </div>
          </div>

          <LinhasRepetiveisDefis titulo="Vendas por revendedor ambulante" campos={CAMPOS_UF_MUNICIPIO_VALOR} linhas={opcional.vendasRevendedorAmbulante ?? []} onChange={(l) => setOpcional('vendasRevendedorAmbulante', l)} />
          <LinhasRepetiveisDefis titulo="Preparos/comercialização de refeições" campos={CAMPOS_UF_MUNICIPIO_VALOR} linhas={opcional.preparosComercializacaoRefeicoes ?? []} onChange={(l) => setOpcional('preparosComercializacaoRefeicoes', l)} />
          <LinhasRepetiveisDefis titulo="Produções rurais" campos={CAMPOS_UF_MUNICIPIO_VALOR} linhas={opcional.producoesRurais ?? []} onChange={(l) => setOpcional('producoesRurais', l)} />
          <LinhasRepetiveisDefis titulo="Aquisições de produtores rurais" campos={CAMPOS_UF_MUNICIPIO_VALOR} linhas={opcional.aquisicoesProdutoresRurais ?? []} onChange={(l) => setOpcional('aquisicoesProdutoresRurais', l)} />
          <LinhasRepetiveisDefis titulo="Aquisições de dispensados de inscrição" campos={CAMPOS_UF_MUNICIPIO_VALOR} linhas={opcional.aquisicoesDispensadosInscricao ?? []} onChange={(l) => setOpcional('aquisicoesDispensadosInscricao', l)} />
          <LinhasRepetiveisDefis
            titulo="Rateio -- regime especial"
            campos={[...CAMPOS_UF_MUNICIPIO_VALOR, { chave: 'numeroRegime', label: 'Nº do regime', tipo: 'texto', largura: 'w-full sm:w-32' }]}
            linhas={opcional.rateiosReceitaRegimeEspecial ?? []}
            onChange={(l) => setOpcional('rateiosReceitaRegimeEspecial', l)}
          />
          <LinhasRepetiveisDefis
            titulo="Rateio -- decisão judicial"
            campos={[...CAMPOS_UF_MUNICIPIO_VALOR, { chave: 'identificacaoDecisao', label: 'Identificação da decisão', tipo: 'texto', largura: 'w-full sm:w-40' }]}
            linhas={opcional.rateiosDecisaoJudicial ?? []}
            onChange={(l) => setOpcional('rateiosDecisaoJudicial', l)}
          />
          <LinhasRepetiveisDefis
            titulo="Rateio -- outros"
            campos={[...CAMPOS_UF_MUNICIPIO_VALOR, { chave: 'origemExigencia', label: 'Origem da exigência', tipo: 'texto', largura: 'w-full sm:w-40' }]}
            linhas={opcional.rateiosReceitaOutrosRateios ?? []}
            onChange={(l) => setOpcional('rateiosReceitaOutrosRateios', l)}
          />
        </div>
      )}

      <div className="space-y-2 border-t pt-3">
        <LinhasRepetiveisDefis titulo="Operações interestaduais" campos={[{ chave: 'uf', label: 'UF', tipo: 'texto', largura: 'w-full sm:w-16' }, { chave: 'valor', label: 'Valor', tipo: 'numero' }, { chave: 'tipoOperacao', label: 'Tipo (1 dígito)', tipo: 'numero', largura: 'w-full sm:w-24' }]} linhas={estabelecimento.operacoesInterestaduais ?? []} onChange={(l) => setCampo('operacoesInterestaduais', l as any)} />
        <LinhasRepetiveisDefis titulo="ISS retido na fonte" campos={CAMPOS_UF_MUNICIPIO_VALOR} linhas={estabelecimento.issRetidosFonte ?? []} onChange={(l) => setCampo('issRetidosFonte', l as any)} />
        <LinhasRepetiveisDefis titulo="Prestações de serviço de comunicação" campos={CAMPOS_UF_MUNICIPIO_VALOR} linhas={estabelecimento.prestacoesServicoComunicacao ?? []} onChange={(l) => setCampo('prestacoesServicoComunicacao', l as any)} />
        <LinhasRepetiveisDefis titulo="Prestações de serviço de transporte" campos={CAMPOS_UF_MUNICIPIO_VALOR} linhas={estabelecimento.prestacoesServicoTransporte ?? []} onChange={(l) => setCampo('prestacoesServicoTransporte', l as any)} />
        <LinhasRepetiveisDefis
          titulo="Mudança para outro município"
          campos={[
            { chave: 'ufOrigem', label: 'UF origem', tipo: 'texto', largura: 'w-full sm:w-16' },
            { chave: 'codigoMunicipioOrigem', label: 'Cód. município origem', tipo: 'texto', largura: 'w-full sm:w-24' },
            { chave: 'ufDestino', label: 'UF destino', tipo: 'texto', largura: 'w-full sm:w-16' },
            { chave: 'codigoMunicipioDestino', label: 'Cód. município destino', tipo: 'texto', largura: 'w-full sm:w-24' },
            { chave: 'dataMudanca', label: 'Data (AAAAMMDD)', tipo: 'numero', largura: 'w-full sm:w-32' },
          ]}
          linhas={estabelecimento.mudancaOutroMunicipio ?? []}
          onChange={(l) => setCampo('mudancaOutroMunicipio', l as any)}
        />
      </div>
    </div>
  );
}
