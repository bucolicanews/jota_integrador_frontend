import { forwardRef } from 'react';

export interface MovimentoRazao {
  dataCompetencia: string;
  origem: string;
  historico: string;
  tipo: 'debito' | 'credito';
  valor: number;
  saldoAcumulado: number;
}

export interface ContaRazao {
  contaId: string;
  codigo: string;
  nome: string;
  saldoInicial: number;
  saldoFinal: number;
  movimentos: MovimentoRazao[];
}

interface RazaoPrintProps {
  razaoSocial: string;
  cnpj: string;
  dataInicio: string;
  dataFim: string;
  contas: ContaRazao[];
  rotuloOrigem: Record<string, string>;
}

const formatarMoeda = (valor: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor ?? 0);
const formatarData = (iso: string) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR') : '—');

const RazaoPrint = forwardRef<HTMLDivElement, RazaoPrintProps>(function RazaoPrint({ razaoSocial, cnpj, dataInicio, dataFim, contas, rotuloOrigem }, ref) {
  return (
    <div ref={ref} className="print-container">
      <div className="print-header">
        <div className="print-header-content">
          <h1>LIVRO RAZÃO</h1>
          <p>Empresa: {razaoSocial} -- CNPJ: {cnpj}</p>
          <p>
            Período: {formatarData(dataInicio)} - {formatarData(dataFim)} | Gerado em: {new Date().toLocaleString('pt-BR')}
          </p>
        </div>
      </div>

      {contas.map((conta) => {
        const totalDebito = conta.movimentos.filter((m) => m.tipo === 'debito').reduce((soma, m) => soma + m.valor, 0);
        const totalCredito = conta.movimentos.filter((m) => m.tipo === 'credito').reduce((soma, m) => soma + m.valor, 0);
        return (
          <div key={conta.contaId} className="print-section" style={{ pageBreakInside: 'avoid' }}>
            <h2 style={{ fontSize: '14px', fontWeight: 'bold', borderBottom: '1px solid #000', paddingBottom: '5px' }}>
              {conta.codigo} -- {conta.nome}
            </h2>
            <table className="print-table">
              <thead>
                <tr>
                  <th style={{ width: '10%' }}>Data</th>
                  <th style={{ width: '10%' }}>Origem</th>
                  <th style={{ width: '30%' }}>Histórico</th>
                  <th style={{ width: '15%', textAlign: 'right' }}>Débito</th>
                  <th style={{ width: '15%', textAlign: 'right' }}>Crédito</th>
                  <th style={{ width: '20%', textAlign: 'right' }}>Saldo Acumulado</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ fontWeight: 'bold', backgroundColor: '#f0f0f0' }}>
                  <td colSpan={5}>SALDO INICIAL</td>
                  <td style={{ textAlign: 'right', color: conta.saldoInicial < 0 ? 'red' : 'blue' }}>{formatarMoeda(conta.saldoInicial)}</td>
                </tr>
                {conta.movimentos.map((m, indice) => (
                  <tr key={indice}>
                    <td>{formatarData(m.dataCompetencia)}</td>
                    <td style={{ fontSize: '8pt' }}>{rotuloOrigem[m.origem] ?? m.origem}</td>
                    <td style={{ fontSize: '9pt' }}>{m.historico}</td>
                    <td style={{ textAlign: 'right', color: 'red' }}>{m.tipo === 'debito' ? formatarMoeda(m.valor) : '-'}</td>
                    <td style={{ textAlign: 'right', color: 'green' }}>{m.tipo === 'credito' ? formatarMoeda(m.valor) : '-'}</td>
                    <td style={{ textAlign: 'right', fontWeight: 500, color: m.saldoAcumulado < 0 ? 'red' : 'blue' }}>{formatarMoeda(m.saldoAcumulado)}</td>
                  </tr>
                ))}
                <tr style={{ fontWeight: 'bold', borderTop: '1px solid #000', backgroundColor: '#e0e0e0' }}>
                  <td colSpan={3}>TOTAIS DO PERÍODO</td>
                  <td style={{ textAlign: 'right', color: 'red' }}>{formatarMoeda(totalDebito)}</td>
                  <td style={{ textAlign: 'right', color: 'green' }}>{formatarMoeda(totalCredito)}</td>
                  <td style={{ textAlign: 'right' }} />
                </tr>
                <tr style={{ fontWeight: 'bold', borderTop: '2px solid #000', backgroundColor: '#c0c0c0' }}>
                  <td colSpan={5}>SALDO FINAL</td>
                  <td style={{ textAlign: 'right', fontSize: '11pt', color: conta.saldoFinal < 0 ? 'red' : 'blue' }}>{formatarMoeda(conta.saldoFinal)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        );
      })}

      <div className="print-signatures">
        <div className="print-signature-line">Assinatura do Contador</div>
        <div className="print-signature-line">Assinatura da Empresa ({razaoSocial})</div>
      </div>
    </div>
  );
});

export default RazaoPrint;
