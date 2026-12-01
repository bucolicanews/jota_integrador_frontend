import { forwardRef } from 'react';
import { LinhaBalanco } from './BalancoPatrimonialPrint';

interface Balanco1ColunaPrintProps {
  razaoSocial: string;
  cnpj: string;
  dataFim: string;
  contasAtivo: LinhaBalanco[];
  contasPassivo: LinhaBalanco[];
  contasPl: LinhaBalanco[];
  totalAtivo: number;
  totalPassivo: number;
  totalPatrimonioLiquido: number;
  resultadoLiquido: number;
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

function renderHeader(titulo: string, razaoSocial: string, cnpj: string, dataFim: string) {
  return (
    <div className="print-header">
      <div className="print-header-content">
        <h1>{titulo}</h1>
        <p>Empresa: {razaoSocial} -- CNPJ: {cnpj}</p>
        <p>Data de Referência: {formatarData(dataFim)}</p>
      </div>
    </div>
  );
}

function renderAssinaturas(razaoSocial: string) {
  return (
    <div className="print-signatures">
      <div className="print-signature-line">Assinatura do Contador</div>
      <div className="print-signature-line">Assinatura da Empresa ({razaoSocial})</div>
    </div>
  );
}

function renderTabela(titulo: string, linhas: LinhaBalanco[], total: number, rotuloTotal: string, razaoSocial: string, cnpj: string, dataFim: string, quebrarPagina: boolean) {
  return (
    <div className="print-section" style={quebrarPagina ? { pageBreakBefore: 'always' } : undefined}>
      {renderHeader(titulo, razaoSocial, cnpj, dataFim)}
      <table className="print-table">
        <thead>
          <tr>
            <th style={{ width: '20%' }}>Conta</th>
            <th style={{ width: '55%' }}>Descrição</th>
            <th style={{ width: '25%', textAlign: 'right' }}>Saldo Final</th>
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
      {renderAssinaturas(razaoSocial)}
    </div>
  );
}

/**
 * Versão 1-coluna, 1 seção por página -- Ativo/Passivo/PL + um resumo final. O legado
 * (jotaCaixa) também quebrava Receita/Despesa em páginas próprias ali, mas essa quebra vinha
 * de contas tipo_principal='Resultado' que o endpoint novo de Balanço não expõe (só
 * ativo/passivo/patrimonio_liquido) -- o resumo final mostra só o resultado líquido já
 * calculado pelo backend, sem o detalhe conta a conta (ver DRE pra isso).
 */
const Balanco1ColunaPrint = forwardRef<HTMLDivElement, Balanco1ColunaPrintProps>(function Balanco1ColunaPrint(
  { razaoSocial, cnpj, dataFim, contasAtivo, contasPassivo, contasPl, totalAtivo, totalPassivo, totalPatrimonioLiquido, resultadoLiquido },
  ref,
) {
  return (
    <div ref={ref} className="print-container">
      {renderTabela('BALANÇO PATRIMONIAL - ATIVO', contasAtivo, totalAtivo, 'TOTAL DO ATIVO', razaoSocial, cnpj, dataFim, false)}
      {renderTabela('BALANÇO PATRIMONIAL - PASSIVO', contasPassivo, totalPassivo, 'TOTAL DO PASSIVO', razaoSocial, cnpj, dataFim, true)}
      {renderTabela('BALANÇO PATRIMONIAL - PATRIMÔNIO LÍQUIDO', contasPl, totalPatrimonioLiquido, 'TOTAL DO PATRIMÔNIO LÍQUIDO', razaoSocial, cnpj, dataFim, true)}

      <div className="print-section" style={{ pageBreakBefore: 'always' }}>
        {renderHeader('RESULTADO DO EXERCÍCIO - RESUMO', razaoSocial, cnpj, dataFim)}
        <table className="print-table" style={{ width: '50%' }}>
          <tbody>
            <tr style={{ fontWeight: 'bold', borderTop: '2px solid #000' }}>
              <th>RESULTADO LÍQUIDO ACUMULADO</th>
              <td style={{ textAlign: 'right', color: resultadoLiquido >= 0 ? 'blue' : 'red' }}>{formatarMoeda(resultadoLiquido)}</td>
            </tr>
          </tbody>
        </table>
        {renderAssinaturas(razaoSocial)}
      </div>
    </div>
  );
});

export default Balanco1ColunaPrint;
