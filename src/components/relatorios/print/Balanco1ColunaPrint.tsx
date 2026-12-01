import { forwardRef } from 'react';
import { LinhaBalanco } from './BalancoPatrimonialPrint';
import { ESTILO_CELULA_NUMERICA, formatarCnpjImpressao, formatarDataImpressao, formatarMoedaImpressao, indentacaoCodigo } from './formatadores';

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

function renderLinhas(linhas: LinhaBalanco[]) {
  return linhas.map((c) => (
    <tr key={c.codigo} className={c.sintetica ? 'linha-sintetica' : undefined}>
      <td style={{ ...indentacaoCodigo(c.nivel), width: '15%' }}>{c.codigo}</td>
      <td style={{ width: '60%' }}>{c.nome}</td>
      <td style={{ ...ESTILO_CELULA_NUMERICA, width: '25%', color: c.saldoFinal < 0 ? '#b00000' : 'inherit' }}>{formatarMoedaImpressao(c.saldoFinal)}</td>
    </tr>
  ));
}

function renderHeader(titulo: string, razaoSocial: string, cnpj: string, dataFim: string) {
  return (
    <div className="print-header">
      <div className="print-header-content">
        <div className="razao-social">{razaoSocial}</div>
        <div className="cnpj">CNPJ: {formatarCnpjImpressao(cnpj)}</div>
        <h1>{titulo}</h1>
        <p className="periodo">Data de Referência: {formatarDataImpressao(dataFim)}</p>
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
            <th style={{ width: '15%' }}>Conta</th>
            <th style={{ width: '60%' }}>Descrição</th>
            <th style={{ width: '25%', textAlign: 'right' }}>Saldo Final</th>
          </tr>
        </thead>
        <tbody>
          {renderLinhas(linhas)}
          <tr className="linha-total-geral">
            <td colSpan={2}>{rotuloTotal}</td>
            <td style={ESTILO_CELULA_NUMERICA}>{formatarMoedaImpressao(total)}</td>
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
      {renderTabela('Balanço Patrimonial -- Ativo', contasAtivo, totalAtivo, 'TOTAL DO ATIVO', razaoSocial, cnpj, dataFim, false)}
      {renderTabela('Balanço Patrimonial -- Passivo', contasPassivo, totalPassivo, 'TOTAL DO PASSIVO', razaoSocial, cnpj, dataFim, true)}
      {renderTabela('Balanço Patrimonial -- Patrimônio Líquido', contasPl, totalPatrimonioLiquido, 'TOTAL DO PATRIMÔNIO LÍQUIDO', razaoSocial, cnpj, dataFim, true)}

      <div className="print-section" style={{ pageBreakBefore: 'always' }}>
        {renderHeader('Resultado do Exercício -- Resumo', razaoSocial, cnpj, dataFim)}
        <table className="print-table" style={{ width: '60%' }}>
          <tbody>
            <tr className="linha-total-geral">
              <th style={{ width: '70%', textAlign: 'left' }}>RESULTADO LÍQUIDO ACUMULADO</th>
              <td style={{ ...ESTILO_CELULA_NUMERICA, color: resultadoLiquido >= 0 ? '#1a3b8b' : '#b00000' }}>{formatarMoedaImpressao(resultadoLiquido)}</td>
            </tr>
          </tbody>
        </table>
        {renderAssinaturas(razaoSocial)}
      </div>
    </div>
  );
});

export default Balanco1ColunaPrint;
