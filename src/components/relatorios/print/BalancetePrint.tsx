import { forwardRef } from 'react';
import { ESTILO_CELULA_NUMERICA, formatarCnpjImpressao, formatarDataImpressao, formatarMoedaImpressao } from './formatadores';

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
          <div className="razao-social">{razaoSocial}</div>
          <div className="cnpj">CNPJ: {formatarCnpjImpressao(cnpj)}</div>
          <h1>Balancete de Verificação</h1>
          <p className="periodo">
            Período: {formatarDataImpressao(dataInicio)} a {formatarDataImpressao(dataFim)} &nbsp;|&nbsp; Gerado em: {new Date().toLocaleString('pt-BR')}
          </p>
        </div>
      </div>

      <div className="print-section">
        <table className="print-table">
          <thead>
            <tr>
              <th style={{ width: '9%' }}>Conta</th>
              <th style={{ width: '31%' }}>Descrição</th>
              <th style={{ width: '8%', textAlign: 'center' }}>Natureza</th>
              <th style={{ width: '13%', textAlign: 'right' }}>Saldo Inicial</th>
              <th style={{ width: '13%', textAlign: 'right' }}>Débito (Mês)</th>
              <th style={{ width: '13%', textAlign: 'right' }}>Crédito (Mês)</th>
              <th style={{ width: '13%', textAlign: 'right' }}>Saldo Final</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((c) => (
              <tr key={c.codigo} className={c.sintetica ? 'linha-sintetica' : undefined}>
                <td style={{ paddingLeft: `${8 + (c.nivel - 1) * 12}px` }}>{c.codigo}</td>
                <td>{c.nome}</td>
                <td style={{ textAlign: 'center', fontSize: '8pt' }}>{natureza(c.saldoFinal)}</td>
                <td style={ESTILO_CELULA_NUMERICA}>{formatarMoedaImpressao(c.saldoInicial)}</td>
                <td style={{ ...ESTILO_CELULA_NUMERICA, color: '#a00000' }}>{formatarMoedaImpressao(c.totalDebito)}</td>
                <td style={{ ...ESTILO_CELULA_NUMERICA, color: '#1a6b1a' }}>{formatarMoedaImpressao(c.totalCredito)}</td>
                <td style={{ ...ESTILO_CELULA_NUMERICA, color: c.saldoFinal < 0 ? '#b00000' : '#1a3b8b' }}>{formatarMoedaImpressao(c.saldoFinal)}</td>
              </tr>
            ))}
            <tr className="linha-total-geral">
              <td colSpan={4}>TOTAIS GERAIS</td>
              <td style={{ ...ESTILO_CELULA_NUMERICA, color: '#a00000' }}>{formatarMoedaImpressao(totalDebito)}</td>
              <td style={{ ...ESTILO_CELULA_NUMERICA, color: '#1a6b1a' }}>{formatarMoedaImpressao(totalCredito)}</td>
              <td style={{ ...ESTILO_CELULA_NUMERICA, color: '#1a3b8b' }}>{formatarMoedaImpressao(totalSaldoFinal)}</td>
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
