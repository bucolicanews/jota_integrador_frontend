import { forwardRef } from 'react';

export interface LinhaBalancete {
  codigo: string;
  nome: string;
  nivel: number;
  sintetica: boolean;
  saldoInicial: number;
  totalDebito: number;
  totalCredito: number;
  saldoFinal: number;
}

interface BalancetePrintProps {
  razaoSocial: string;
  cnpj: string;
  dataInicio: string;
  dataFim: string;
  linhas: LinhaBalancete[];
  totalDebito: number;
  totalCredito: number;
  totalSaldoFinal: number;
}

const formatarMoeda = (valor: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor ?? 0);
const formatarData = (iso: string) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR') : '—');
// Simplificação: natureza derivada do sinal do saldo final (não a natureza contábil "de
// origem" da conta, que exigiria o tipo da conta -- ativo/despesa são devedoras mesmo com
// saldo positivo, passivo/receita credoras; aqui é só rótulo de leitura rápida no impresso).
const natureza = (saldoFinal: number) => (saldoFinal >= 0 ? 'Devedora' : 'Credora');

const BalancetePrint = forwardRef<HTMLDivElement, BalancetePrintProps>(function BalancetePrint(
  { razaoSocial, cnpj, dataInicio, dataFim, linhas, totalDebito, totalCredito, totalSaldoFinal },
  ref,
) {
  return (
    <div ref={ref} className="print-container">
      <div className="print-header">
        <div className="print-header-content">
          <h1>BALANCETE DE VERIFICAÇÃO</h1>
          <p>Empresa: {razaoSocial} -- CNPJ: {cnpj}</p>
          <p>
            Período: {formatarData(dataInicio)} - {formatarData(dataFim)} | Gerado em: {new Date().toLocaleString('pt-BR')}
          </p>
        </div>
      </div>

      <div className="print-section">
        <table className="print-table">
          <thead>
            <tr>
              <th style={{ width: '10%' }}>Conta</th>
              <th style={{ width: '25%' }}>Descrição</th>
              <th style={{ width: '10%', textAlign: 'center' }}>Natureza</th>
              <th style={{ width: '15%', textAlign: 'right' }}>Saldo Inicial</th>
              <th style={{ width: '15%', textAlign: 'right' }}>Débito (Mês)</th>
              <th style={{ width: '15%', textAlign: 'right' }}>Crédito (Mês)</th>
              <th style={{ width: '10%', textAlign: 'right' }}>Saldo Final</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((c) => (
              <tr key={c.codigo} style={{ fontWeight: c.sintetica ? 'bold' : 'normal', backgroundColor: c.sintetica ? '#f0f0f0' : 'white', fontSize: c.sintetica ? '10pt' : '9pt' }}>
                <td style={{ paddingLeft: `${(c.nivel - 1) * 10}px` }}>{c.codigo}</td>
                <td>{c.nome}</td>
                <td style={{ textAlign: 'center', fontSize: '8pt' }}>{natureza(c.saldoFinal)}</td>
                <td style={{ textAlign: 'right' }}>{formatarMoeda(c.saldoInicial)}</td>
                <td style={{ textAlign: 'right', color: 'red' }}>{formatarMoeda(c.totalDebito)}</td>
                <td style={{ textAlign: 'right', color: 'green' }}>{formatarMoeda(c.totalCredito)}</td>
                <td style={{ textAlign: 'right', fontWeight: 'bold', color: c.saldoFinal < 0 ? 'red' : 'blue' }}>{formatarMoeda(c.saldoFinal)}</td>
              </tr>
            ))}
            <tr style={{ fontWeight: 'bold', borderTop: '2px solid #000', backgroundColor: '#c0c0c0' }}>
              <td colSpan={4}>TOTAIS GERAIS</td>
              <td style={{ textAlign: 'right', color: 'red' }}>{formatarMoeda(totalDebito)}</td>
              <td style={{ textAlign: 'right', color: 'green' }}>{formatarMoeda(totalCredito)}</td>
              <td style={{ textAlign: 'right', color: 'blue' }}>{formatarMoeda(totalSaldoFinal)}</td>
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

export default BalancetePrint;
