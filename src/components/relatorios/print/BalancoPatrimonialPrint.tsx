import { forwardRef } from 'react';

export interface LinhaBalanco {
  codigo: string;
  nome: string;
  nivel: number;
  sintetica: boolean;
  saldoFinal: number;
}

interface BalancoPatrimonialPrintProps {
  razaoSocial: string;
  cnpj: string;
  dataFim: string;
  contasAtivo: LinhaBalanco[];
  contasPassivoPl: LinhaBalanco[];
  totalAtivo: number;
  totalPassivo: number;
  totalPassivoPl: number;
  fechado: boolean;
}

const formatarMoeda = (valor: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor ?? 0);
const formatarData = (iso: string) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR') : '—');

function renderLinhas(linhas: LinhaBalanco[]) {
  return linhas.map((c) => (
    <tr key={c.codigo} style={{ fontWeight: c.sintetica ? 'bold' : 'normal', backgroundColor: c.sintetica ? '#f0f0f0' : 'white', fontSize: c.sintetica ? '10pt' : '9pt' }}>
      <td style={{ paddingLeft: `${(c.nivel - 1) * 10}px`, width: '20%' }}>{c.codigo}</td>
      <td style={{ width: '55%' }}>{c.nome}</td>
      <td style={{ textAlign: 'right', width: '25%', color: c.saldoFinal < 0 ? 'red' : 'inherit' }}>{formatarMoeda(c.saldoFinal)}</td>
    </tr>
  ));
}

const BalancoPatrimonialPrint = forwardRef<HTMLDivElement, BalancoPatrimonialPrintProps>(function BalancoPatrimonialPrint(
  { razaoSocial, cnpj, dataFim, contasAtivo, contasPassivoPl, totalAtivo, totalPassivo, totalPassivoPl, fechado },
  ref,
) {
  return (
    <div ref={ref} className="print-container">
      <div className="print-header">
        <div className="print-header-content">
          <h1>BALANÇO PATRIMONIAL</h1>
          <p>Empresa: {razaoSocial} -- CNPJ: {cnpj}</p>
          <p>
            Data de Referência: {formatarData(dataFim)} | Status: {fechado ? 'Equilibrado' : 'Desequilibrado'}
          </p>
        </div>
      </div>

      <div className="print-section" style={{ display: 'flex', justifyContent: 'space-between', gap: '20px' }}>
        <div style={{ flex: 1, border: '1px solid #000', padding: '10px' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 'bold', color: 'green', marginBottom: '10px' }}>ATIVO</h2>
          <table className="print-table">
            <thead>
              <tr>
                <th style={{ width: '20%' }}>Conta</th>
                <th style={{ width: '55%' }}>Descrição</th>
                <th style={{ width: '25%', textAlign: 'right' }}>Saldo Final</th>
              </tr>
            </thead>
            <tbody>
              {renderLinhas(contasAtivo)}
              <tr style={{ fontWeight: 'bold', borderTop: '2px solid #000', backgroundColor: '#e0e0e0' }}>
                <td colSpan={2}>TOTAL DO ATIVO</td>
                <td style={{ textAlign: 'right' }}>{formatarMoeda(totalAtivo)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div style={{ flex: 1, border: '1px solid #000', padding: '10px' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 'bold', color: 'red', marginBottom: '10px' }}>PASSIVO E PATRIMÔNIO LÍQUIDO</h2>
          <table className="print-table">
            <thead>
              <tr>
                <th style={{ width: '20%' }}>Conta</th>
                <th style={{ width: '55%' }}>Descrição</th>
                <th style={{ width: '25%', textAlign: 'right' }}>Saldo Final</th>
              </tr>
            </thead>
            <tbody>
              {renderLinhas(contasPassivoPl)}
              <tr style={{ fontWeight: 'bold', backgroundColor: '#f0f0f0' }}>
                <td colSpan={2}>TOTAL DO PASSIVO</td>
                <td style={{ textAlign: 'right' }}>{formatarMoeda(totalPassivo)}</td>
              </tr>
              <tr style={{ fontWeight: 'bold', borderTop: '2px solid #000', backgroundColor: '#e0e0e0' }}>
                <td colSpan={2}>TOTAL DO PASSIVO + PL</td>
                <td style={{ textAlign: 'right' }}>{formatarMoeda(totalPassivoPl)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="print-signatures">
        <div className="print-signature-line">Assinatura do Contador</div>
        <div className="print-signature-line">Assinatura da Empresa ({razaoSocial})</div>
      </div>
    </div>
  );
});

export default BalancoPatrimonialPrint;
