import { forwardRef } from 'react';
import { ESTILO_CELULA_NUMERICA, formatarCnpjImpressao, formatarDataImpressao, formatarMoedaImpressao } from './formatadores';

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

const RazaoPrint = forwardRef<HTMLDivElement, RazaoPrintProps>(function RazaoPrint({ razaoSocial, cnpj, dataInicio, dataFim, contas, rotuloOrigem }, ref) {
  return (
    <div ref={ref} className="print-container">
      <div className="print-header">
        <div className="print-header-content">
          <div className="razao-social">{razaoSocial}</div>
          <div className="cnpj">CNPJ: {formatarCnpjImpressao(cnpj)}</div>
          <h1>Livro Razão</h1>
          <p className="periodo">
            Período: {formatarDataImpressao(dataInicio)} a {formatarDataImpressao(dataFim)} &nbsp;|&nbsp; Gerado em: {new Date().toLocaleString('pt-BR')}
          </p>
        </div>
      </div>

      {contas.map((conta) => {
        const totalDebito = conta.movimentos.filter((m) => m.tipo === 'debito').reduce((soma, m) => soma + m.valor, 0);
        const totalCredito = conta.movimentos.filter((m) => m.tipo === 'credito').reduce((soma, m) => soma + m.valor, 0);
        return (
          <div key={conta.contaId} className="print-section" style={{ pageBreakInside: 'avoid' }}>
            <h2 style={{ fontWeight: 'bold', borderBottom: '1.5px solid #000', paddingBottom: '4px', marginBottom: '2px' }}>
              {conta.codigo} -- {conta.nome}
            </h2>
            <table className="print-table">
              <thead>
                <tr>
                  <th style={{ width: '10%' }}>Data</th>
                  <th style={{ width: '12%' }}>Origem</th>
                  <th style={{ width: '38%' }}>Histórico</th>
                  <th style={{ width: '13%', textAlign: 'right' }}>Débito</th>
                  <th style={{ width: '13%', textAlign: 'right' }}>Crédito</th>
                  <th style={{ width: '14%', textAlign: 'right' }}>Saldo Acumulado</th>
                </tr>
              </thead>
              <tbody>
                <tr className="linha-subtotal">
                  <td colSpan={5}>SALDO INICIAL</td>
                  <td style={{ ...ESTILO_CELULA_NUMERICA, color: conta.saldoInicial < 0 ? '#b00000' : '#1a3b8b' }}>{formatarMoedaImpressao(conta.saldoInicial)}</td>
                </tr>
                {conta.movimentos.map((m, indice) => (
                  <tr key={indice}>
                    <td>{formatarDataImpressao(m.dataCompetencia)}</td>
                    <td style={{ fontSize: '8pt' }}>{rotuloOrigem[m.origem] ?? m.origem}</td>
                    <td style={{ fontSize: '9pt' }}>{m.historico}</td>
                    <td style={{ ...ESTILO_CELULA_NUMERICA, color: '#a00000' }}>{m.tipo === 'debito' ? formatarMoedaImpressao(m.valor) : '-'}</td>
                    <td style={{ ...ESTILO_CELULA_NUMERICA, color: '#1a6b1a' }}>{m.tipo === 'credito' ? formatarMoedaImpressao(m.valor) : '-'}</td>
                    <td style={{ ...ESTILO_CELULA_NUMERICA, color: m.saldoAcumulado < 0 ? '#b00000' : '#1a3b8b' }}>{formatarMoedaImpressao(m.saldoAcumulado)}</td>
                  </tr>
                ))}
                <tr className="linha-subtotal">
                  <td colSpan={3}>TOTAIS DO PERÍODO</td>
                  <td style={{ ...ESTILO_CELULA_NUMERICA, color: '#a00000' }}>{formatarMoedaImpressao(totalDebito)}</td>
                  <td style={{ ...ESTILO_CELULA_NUMERICA, color: '#1a6b1a' }}>{formatarMoedaImpressao(totalCredito)}</td>
                  <td />
                </tr>
                <tr className="linha-total-geral">
                  <td colSpan={5}>SALDO FINAL</td>
                  <td style={{ ...ESTILO_CELULA_NUMERICA, color: conta.saldoFinal < 0 ? '#b00000' : '#1a3b8b' }}>{formatarMoedaImpressao(conta.saldoFinal)}</td>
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
