import { forwardRef } from 'react';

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

const formatarMoeda = (valor: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor ?? 0);
const formatarData = (iso: string) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR') : '—');

function renderLinhas(linhas: LinhaDre[]) {
  return linhas.map((c) => (
    <tr key={c.codigo} style={{ fontWeight: c.sintetica ? 'bold' : 'normal', backgroundColor: c.sintetica ? '#f0f0f0' : 'white', fontSize: c.sintetica ? '10pt' : '9pt' }}>
      <td style={{ paddingLeft: `${(c.nivel - 1) * 10}px`, width: '20%' }}>{c.codigo}</td>
      <td style={{ width: '55%' }}>{c.nome}</td>
      <td style={{ textAlign: 'right', width: '25%', color: c.valorPeriodo < 0 ? 'red' : 'inherit' }}>{formatarMoeda(c.valorPeriodo)}</td>
    </tr>
  ));
}

function renderSecao(titulo: string, linhas: LinhaDre[], total: number, rotuloTotal: string, cor: string) {
  if (linhas.length === 0) return null;
  return (
    <div className="print-section" style={{ pageBreakBefore: 'avoid' }}>
      <h2 style={{ fontSize: '14px', fontWeight: 'bold', color: cor, marginBottom: '5px' }}>{titulo}</h2>
      <table className="print-table">
        <thead>
          <tr>
            <th style={{ width: '20%' }}>Conta</th>
            <th style={{ width: '55%' }}>Descrição</th>
            <th style={{ width: '25%', textAlign: 'right' }}>Valor</th>
          </tr>
        </thead>
        <tbody>
          {renderLinhas(linhas)}
          <tr style={{ fontWeight: 'bold', borderTop: '2px solid #000', backgroundColor: '#e0e0e0' }}>
            <td colSpan={2}>{rotuloTotal}</td>
            <td style={{ textAlign: 'right' }}>{formatarMoeda(total)}</td>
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
          <h1>DEMONSTRAÇÃO DO RESULTADO DO EXERCÍCIO (DRE)</h1>
          <p>Empresa: {razaoSocial} -- CNPJ: {cnpj}</p>
          <p>
            Período: {formatarData(dataInicio)} - {formatarData(dataFim)} | Gerado em: {new Date().toLocaleString('pt-BR')}
          </p>
        </div>
      </div>

      {renderSecao('1. RECEITA BRUTA', contasReceita, totalReceita, 'TOTAL RECEITA BRUTA', 'green')}
      {renderSecao('2. CUSTO DAS VENDAS (CMV/CPV)', contasCusto, totalCusto, 'TOTAL CUSTOS', 'red')}

      <div className="print-section" style={{ pageBreakBefore: 'avoid' }}>
        <h2 style={{ fontSize: '14px', fontWeight: 'bold', color: 'blue', marginBottom: '5px' }}>RESULTADO BRUTO</h2>
        <table className="print-table">
          <tbody>
            <tr style={{ fontWeight: 'bold', backgroundColor: '#e0e0e0' }}>
              <td style={{ width: '75%' }}>RECEITA BRUTA - CUSTOS</td>
              <td style={{ textAlign: 'right', width: '25%' }}>{formatarMoeda(totalReceita - totalCusto)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {renderSecao('3. DESPESAS OPERACIONAIS', contasDespesa, totalDespesa, 'TOTAL DESPESAS', 'red')}

      <div className="print-section" style={{ pageBreakBefore: 'avoid' }}>
        <h2 style={{ fontSize: '16px', fontWeight: 'bold', color: resultadoLiquido >= 0 ? 'green' : 'red', marginBottom: '5px' }}>RESULTADO LÍQUIDO DO EXERCÍCIO</h2>
        <table className="print-table">
          <tbody>
            <tr style={{ fontWeight: 'bold', borderTop: '2px solid #000', backgroundColor: '#c0c0c0' }}>
              <td style={{ width: '75%' }}>RESULTADO BRUTO - DESPESAS</td>
              <td style={{ textAlign: 'right', width: '25%' }}>{formatarMoeda(resultadoLiquido)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
});

export default DREPrint;
