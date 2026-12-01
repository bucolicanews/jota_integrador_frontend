import { forwardRef } from 'react';
import { ESTILO_CELULA_NUMERICA, formatarCnpjImpressao, formatarDataImpressao, formatarMoedaImpressao, indentacaoCodigo } from './formatadores';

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
  /** Lado a lado (paisagem, tem largura de sobra) vs empilhado (retrato, página estreita --
   * lado a lado ali deixava Conta/Descrição/Saldo espremidos em ~48% da largura). */
  paisagem?: boolean;
}

// Paisagem tem mais largura absoluta de sobra (A4 landscape), mesmo as duas tabelas ficando
// lado a lado -- vale dar mais % pra coluna de código ali. Retrato (tabela em largura
// cheia) continua com 16%, que já é suficiente.
function renderLinhas(linhas: LinhaBalanco[], larguraCodigo: string, larguraNome: string) {
  return linhas.map((c) => (
    <tr key={c.codigo} className={c.sintetica ? 'linha-sintetica' : undefined}>
      <td style={{ ...indentacaoCodigo(c.nivel), width: larguraCodigo }}>{c.codigo}</td>
      <td style={{ width: larguraNome }}>{c.nome}</td>
      <td style={{ ...ESTILO_CELULA_NUMERICA, width: '25%', color: c.saldoFinal < 0 ? '#b00000' : 'inherit' }}>{formatarMoedaImpressao(c.saldoFinal)}</td>
    </tr>
  ));
}

function Tabela({
  titulo,
  cor,
  linhas,
  paisagem,
  children,
}: {
  titulo: string;
  cor: string;
  linhas: LinhaBalanco[];
  paisagem?: boolean;
  children: React.ReactNode;
}) {
  const larguraCodigo = paisagem ? '20%' : '16%';
  const larguraNome = paisagem ? '55%' : '59%';
  return (
    <div>
      <h2 style={{ fontWeight: 'bold', color: cor, marginBottom: '6px' }}>{titulo}</h2>
      <table className="print-table">
        <thead>
          <tr>
            <th style={{ width: larguraCodigo }}>Conta</th>
            <th style={{ width: larguraNome }}>Descrição</th>
            <th style={{ width: '25%', textAlign: 'right' }}>Saldo Final</th>
          </tr>
        </thead>
        <tbody>
          {renderLinhas(linhas, larguraCodigo, larguraNome)}
          {children}
        </tbody>
      </table>
    </div>
  );
}

const BalancoPatrimonialPrint = forwardRef<HTMLDivElement, BalancoPatrimonialPrintProps>(function BalancoPatrimonialPrint(
  { razaoSocial, cnpj, dataFim, contasAtivo, contasPassivoPl, totalAtivo, totalPassivo, totalPassivoPl, fechado, paisagem },
  ref,
) {
  const ativo = (
    <Tabela titulo="ATIVO" cor="#1a6b1a" linhas={contasAtivo} paisagem={paisagem}>
      <tr className="linha-total-geral">
        <td colSpan={2}>TOTAL DO ATIVO</td>
        <td style={ESTILO_CELULA_NUMERICA}>{formatarMoedaImpressao(totalAtivo)}</td>
      </tr>
    </Tabela>
  );

  const passivoPl = (
    <Tabela titulo="PASSIVO E PATRIMÔNIO LÍQUIDO" cor="#a00000" linhas={contasPassivoPl} paisagem={paisagem}>
      <tr className="linha-subtotal">
        <td colSpan={2}>TOTAL DO PASSIVO</td>
        <td style={ESTILO_CELULA_NUMERICA}>{formatarMoedaImpressao(totalPassivo)}</td>
      </tr>
      <tr className="linha-total-geral">
        <td colSpan={2}>TOTAL DO PASSIVO + PATRIMÔNIO LÍQUIDO</td>
        <td style={ESTILO_CELULA_NUMERICA}>{formatarMoedaImpressao(totalPassivoPl)}</td>
      </tr>
    </Tabela>
  );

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

      {paisagem ? (
        <div className="print-section" style={{ display: 'flex', justifyContent: 'space-between', gap: '24px' }}>
          <div style={{ flex: 1 }}>{ativo}</div>
          <div style={{ flex: 1 }}>{passivoPl}</div>
        </div>
      ) : (
        <>
          <div className="print-section">{ativo}</div>
          <div className="print-section">{passivoPl}</div>
        </>
      )}

      <div className="print-signatures">
        <div className="print-signature-line">Assinatura do Contador</div>
        <div className="print-signature-line">Assinatura da Empresa ({razaoSocial})</div>
      </div>
      <p className="print-rodape">Gerado em {new Date().toLocaleString('pt-BR')}</p>
    </div>
  );
});

export default BalancoPatrimonialPrint;
