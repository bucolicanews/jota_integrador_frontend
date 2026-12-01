import { forwardRef } from 'react';
import { ESTILO_CELULA_NUMERICA, formatarCnpjImpressao, formatarDataImpressao, formatarMoedaImpressao, indentacaoCodigo } from './formatadores';

export interface LinhaDre {
  codigo: string;
  nome: string;
  nivel: number;
  sintetica: boolean;
  valorPeriodo: number;
}

interface DREPrintProps {
  razaoSocial: string;
  cnpj: string;
  dataInicio: string;
  dataFim: string;
  contasReceita: LinhaDre[];
  contasCusto: LinhaDre[];
  contasDespesa: LinhaDre[];
  totalReceita: number;
  totalCusto: number;
  totalDespesa: number;
  resultadoLiquido: number;
}

function renderLinhas(linhas: LinhaDre[]) {
  return linhas.map((c) => (
    <tr key={c.codigo} className={c.sintetica ? 'linha-sintetica' : undefined}>
      <td style={{ ...indentacaoCodigo(c.nivel), width: '15%' }}>{c.codigo}</td>
      <td style={{ width: '60%' }}>{c.nome}</td>
      <td style={{ ...ESTILO_CELULA_NUMERICA, width: '25%', color: c.valorPeriodo < 0 ? '#b00000' : 'inherit' }}>{formatarMoedaImpressao(c.valorPeriodo)}</td>
    </tr>
  ));
}

function renderSecao(titulo: string, linhas: LinhaDre[], total: number, rotuloTotal: string, cor: string) {
  if (linhas.length === 0) return null;
  return (
    <div className="print-section" style={{ pageBreakBefore: 'avoid' }}>
      <h2 style={{ fontWeight: 'bold', color: cor, marginBottom: '6px' }}>{titulo}</h2>
      <table className="print-table">
        <thead>
          <tr>
            <th style={{ width: '15%' }}>Conta</th>
            <th style={{ width: '60%' }}>Descrição</th>
            <th style={{ width: '25%', textAlign: 'right' }}>Valor</th>
          </tr>
        </thead>
        <tbody>
          {renderLinhas(linhas)}
          <tr className="linha-subtotal">
            <td colSpan={2}>{rotuloTotal}</td>
            <td style={ESTILO_CELULA_NUMERICA}>{formatarMoedaImpressao(total)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

const DREPrint = forwardRef<HTMLDivElement, DREPrintProps>(function DREPrint(
  { razaoSocial, cnpj, dataInicio, dataFim, contasReceita, contasCusto, contasDespesa, totalReceita, totalCusto, totalDespesa, resultadoLiquido },
  ref,
) {
  return (
    <div ref={ref} className="print-container">
      <div className="print-header">
        <div className="print-header-content">
          <div className="razao-social">{razaoSocial}</div>
          <div className="cnpj">CNPJ: {formatarCnpjImpressao(cnpj)}</div>
          <h1>Demonstração do Resultado do Exercício (DRE)</h1>
          <p className="periodo">
            Período: {formatarDataImpressao(dataInicio)} a {formatarDataImpressao(dataFim)} &nbsp;|&nbsp; Gerado em: {new Date().toLocaleString('pt-BR')}
          </p>
        </div>
      </div>

      {renderSecao('1. Receita Bruta', contasReceita, totalReceita, 'TOTAL RECEITA BRUTA', '#1a6b1a')}
      {renderSecao('2. Custo das Vendas (CMV/CPV)', contasCusto, totalCusto, 'TOTAL CUSTOS', '#a00000')}

      <div className="print-section" style={{ pageBreakBefore: 'avoid' }}>
        <h2 style={{ fontWeight: 'bold', color: '#1a3b8b', marginBottom: '6px' }}>RESULTADO BRUTO</h2>
        <table className="print-table">
          <tbody>
            <tr className="linha-subtotal">
              <td style={{ width: '75%' }}>RECEITA BRUTA (-) CUSTOS</td>
              <td style={{ ...ESTILO_CELULA_NUMERICA, width: '25%' }}>{formatarMoedaImpressao(totalReceita - totalCusto)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {renderSecao('3. Despesas Operacionais', contasDespesa, totalDespesa, 'TOTAL DESPESAS', '#a00000')}

      <div className="print-section" style={{ pageBreakBefore: 'avoid' }}>
        <h2 style={{ fontWeight: 'bold', marginBottom: '6px' }}>RESULTADO LÍQUIDO DO EXERCÍCIO</h2>
        <table className="print-table">
          <tbody>
            <tr className="linha-total-geral">
              <td style={{ width: '75%' }}>RESULTADO BRUTO (-) DESPESAS</td>
              <td style={{ ...ESTILO_CELULA_NUMERICA, width: '25%', color: resultadoLiquido >= 0 ? '#1a3b8b' : '#b00000' }}>{formatarMoedaImpressao(resultadoLiquido)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="print-signatures">
        <div className="print-signature-line">Assinatura do Contador</div>
        <div className="print-signature-line">Assinatura da Empresa ({razaoSocial})</div>
      </div>
    </div>
  );
});

export default DREPrint;
