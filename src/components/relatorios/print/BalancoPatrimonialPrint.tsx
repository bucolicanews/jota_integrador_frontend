import { forwardRef } from 'react';
import { ESTILO_CELULA_NUMERICA, formatarCnpjImpressao, formatarDataImpressao, formatarMoedaImpressao } from './formatadores';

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

function renderLinhas(linhas: LinhaBalanco[]) {
  return linhas.map((c) => (
    <tr key={c.codigo} className={c.sintetica ? 'linha-sintetica' : undefined}>
      <td style={{ paddingLeft: `${10 + (c.nivel - 1) * 14}px`, width: '15%' }}>{c.codigo}</td>
      <td style={{ width: '60%' }}>{c.nome}</td>
      <td style={{ ...ESTILO_CELULA_NUMERICA, width: '25%', color: c.saldoFinal < 0 ? '#b00000' : 'inherit' }}>{formatarMoedaImpressao(c.saldoFinal)}</td>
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
          <div className="razao-social">{razaoSocial}</div>
          <div className="cnpj">CNPJ: {formatarCnpjImpressao(cnpj)}</div>
          <h1>Balanço Patrimonial</h1>
          <p className="periodo">
            Data de Referência: {formatarDataImpressao(dataFim)} &nbsp;|&nbsp; Situação: {fechado ? 'Equilibrado' : 'Desequilibrado'}
          </p>
        </div>
      </div>

      <div className="print-section" style={{ display: 'flex', justifyContent: 'space-between', gap: '14px' }}>
        <div style={{ flex: 1 }}>
          <h2 style={{ fontWeight: 'bold', color: '#1a6b1a', marginBottom: '6px' }}>ATIVO</h2>
          <table className="print-table">
            <thead>
              <tr>
                <th style={{ width: '15%' }}>Conta</th>
                <th style={{ width: '60%' }}>Descrição</th>
                <th style={{ width: '25%', textAlign: 'right' }}>Saldo Final</th>
              </tr>
            </thead>
            <tbody>
              {renderLinhas(contasAtivo)}
              <tr className="linha-total-geral">
                <td colSpan={2}>TOTAL DO ATIVO</td>
                <td style={ESTILO_CELULA_NUMERICA}>{formatarMoedaImpressao(totalAtivo)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div style={{ flex: 1 }}>
          <h2 style={{ fontWeight: 'bold', color: '#a00000', marginBottom: '6px' }}>PASSIVO E PATRIMÔNIO LÍQUIDO</h2>
          <table className="print-table">
            <thead>
              <tr>
                <th style={{ width: '15%' }}>Conta</th>
                <th style={{ width: '60%' }}>Descrição</th>
                <th style={{ width: '25%', textAlign: 'right' }}>Saldo Final</th>
              </tr>
            </thead>
            <tbody>
              {renderLinhas(contasPassivoPl)}
              <tr className="linha-subtotal">
                <td colSpan={2}>TOTAL DO PASSIVO</td>
                <td style={ESTILO_CELULA_NUMERICA}>{formatarMoedaImpressao(totalPassivo)}</td>
              </tr>
              <tr className="linha-total-geral">
                <td colSpan={2}>TOTAL DO PASSIVO + PATRIMÔNIO LÍQUIDO</td>
                <td style={ESTILO_CELULA_NUMERICA}>{formatarMoedaImpressao(totalPassivoPl)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="print-signatures">
        <div className="print-signature-line">Assinatura do Contador</div>
        <div className="print-signature-line">Assinatura da Empresa ({razaoSocial})</div>
      </div>
      <p className="print-rodape">Gerado em {new Date().toLocaleString('pt-BR')}</p>
    </div>
  );
});

export default BalancoPatrimonialPrint;
