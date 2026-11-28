import { useState } from 'react';
import { Printer, Search } from 'lucide-react';
import LayoutPrincipal from '../../components/layout/LayoutPrincipal';
import { consultarCnpjCompleto } from '../../servicos/consultaCnpj';
import { validarCnpj } from '../../utils/validarCnpj';
import { showError } from '../../utils/toast';

const formatarCnpj = (digitos) =>
  digitos.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');

const formatarData = (iso) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR') : '—');

const formatarMoeda = (valor) =>
  typeof valor === 'number' ? valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—';

const formatarTelefone = (ddd) => (ddd ? `(${ddd.slice(0, 2)}) ${ddd.slice(2)}` : null);

function Campo({ rotulo, valor }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase text-gray-500">{rotulo}</p>
      <p className="text-sm text-gray-900">{valor ?? '—'}</p>
    </div>
  );
}

function Secao({ titulo, children }) {
  return (
    <div className="rounded-lg bg-white p-5 shadow">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-gray-500">{titulo}</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </div>
  );
}

function montarHtmlRelatorio(dados) {
  const cnpjFormatado = formatarCnpj(dados.cnpj);
  const telefones = [formatarTelefone(dados.ddd_telefone_1), formatarTelefone(dados.ddd_telefone_2)]
    .filter(Boolean)
    .join(' / ') || '—';
  const endereco = [
    [dados.logradouro, dados.numero].filter(Boolean).join(', '),
    dados.complemento,
    dados.bairro,
    [dados.municipio, dados.uf].filter(Boolean).join(' - '),
    dados.cep,
  ]
    .filter(Boolean)
    .join(' · ');

  const linhaCampo = (rotulo, valor) =>
    `<div style="padding:2mm 0"><div style="font-size:7pt;color:#666;text-transform:uppercase">${rotulo}</div><div style="font-size:9.5pt">${valor ?? '—'}</div></div>`;

  const secao = (titulo, camposHtml) => `
    <table style="width:100%;border-collapse:collapse;margin-bottom:4mm">
      <tr><td style="padding:2mm 0;border-bottom:1px solid #000;font-size:10pt;font-weight:bold;text-transform:uppercase">${titulo}</td></tr>
      <tr><td><div style="display:flex;flex-wrap:wrap;gap:0 8mm">${camposHtml}</div></td></tr>
    </table>`;

  const dadosCadastrais = secao(
    'Dados cadastrais',
    [
      linhaCampo('Razão social', dados.razao_social),
      linhaCampo('Nome fantasia', dados.nome_fantasia),
      linhaCampo('CNPJ', cnpjFormatado),
      linhaCampo('Matriz/Filial', dados.descricao_identificador_matriz_filial),
      linhaCampo('Natureza jurídica', dados.natureza_juridica),
      linhaCampo('Porte', dados.porte),
      linhaCampo('Capital social', formatarMoeda(dados.capital_social)),
      linhaCampo('Início de atividade', formatarData(dados.data_inicio_atividade)),
      linhaCampo('Situação cadastral', `${dados.descricao_situacao_cadastral} (${formatarData(dados.data_situacao_cadastral)})`),
      linhaCampo('Motivo situação', dados.descricao_motivo_situacao_cadastral),
    ].join(''),
  );

  const regime = secao(
    'Regime tributário',
    [
      linhaCampo('Simples Nacional', dados.opcao_pelo_simples ? `Optante desde ${formatarData(dados.data_opcao_pelo_simples)}` : 'Não optante'),
      linhaCampo('MEI', dados.opcao_pelo_mei ? `Optante desde ${formatarData(dados.data_opcao_pelo_mei)}` : 'Não optante'),
    ].join(''),
  );

  const atividade = secao(
    'Atividade econômica',
    [
      linhaCampo('CNAE principal', `${dados.cnae_fiscal} - ${dados.cnae_fiscal_descricao}`),
      ...(dados.cnaes_secundarios ?? []).map((c) => linhaCampo('CNAE secundário', `${c.codigo} - ${c.descricao}`)),
    ].join(''),
  );

  const contato = secao(
    'Endereço e contato',
    [linhaCampo('Endereço', endereco || '—'), linhaCampo('Telefone', telefones), linhaCampo('E-mail', dados.email)].join(''),
  );

  const historicoTributario = (dados.regime_tributario ?? [])
    .slice()
    .sort((a, b) => b.ano - a.ano)
    .map((r) => `<tr><td style="padding:1mm 2mm;border-bottom:1px solid #ddd">${r.ano}</td><td style="padding:1mm 2mm;border-bottom:1px solid #ddd">${r.forma_de_tributacao}</td></tr>`)
    .join('');

  const historico = historicoTributario
    ? `<table style="width:100%;border-collapse:collapse;margin-bottom:4mm">
        <tr><td style="padding:2mm 0;border-bottom:1px solid #000;font-size:10pt;font-weight:bold;text-transform:uppercase">Histórico de tributação (escrituração contábil)</td></tr>
        <tr><td><table style="width:100%;border-collapse:collapse;font-size:8.5pt"><tr style="background:#f0f0f0"><td style="padding:1mm 2mm">Ano</td><td style="padding:1mm 2mm">Forma de tributação</td></tr>${historicoTributario}</table></td></tr>
      </table>`
    : '';

  const socios = (dados.qsa ?? [])
    .map(
      (s) =>
        `<tr><td style="padding:1mm 2mm;border-bottom:1px solid #ddd">${s.nome_socio}</td><td style="padding:1mm 2mm;border-bottom:1px solid #ddd">${s.qualificacao_socio}</td><td style="padding:1mm 2mm;border-bottom:1px solid #ddd">${s.cnpj_cpf_do_socio}</td><td style="padding:1mm 2mm;border-bottom:1px solid #ddd">${formatarData(s.data_entrada_sociedade)}</td></tr>`,
    )
    .join('');

  const quadroSocietario = socios
    ? `<table style="width:100%;border-collapse:collapse;margin-bottom:4mm">
        <tr><td style="padding:2mm 0;border-bottom:1px solid #000;font-size:10pt;font-weight:bold;text-transform:uppercase">Quadro de sócios e administradores (QSA)</td></tr>
        <tr><td><table style="width:100%;border-collapse:collapse;font-size:8.5pt"><tr style="background:#f0f0f0"><td style="padding:1mm 2mm">Nome</td><td style="padding:1mm 2mm">Qualificação</td><td style="padding:1mm 2mm">CPF/CNPJ</td><td style="padding:1mm 2mm">Entrada</td></tr>${socios}</table></td></tr>
      </table>`
    : '';

  return `<!DOCTYPE html><html><head><title>Consulta CNPJ ${cnpjFormatado}</title>
    <style>
      @page { size: A4 portrait; margin: 12mm; }
      body { font-family: Arial, sans-serif; margin: 0; color: #111; }
      .cabecalho { text-align: center; border-bottom: 2px solid #000; padding-bottom: 3mm; margin-bottom: 5mm; }
      .cabecalho h1 { font-size: 14pt; margin: 0 0 1mm; }
      .cabecalho p { font-size: 8pt; color: #666; margin: 0; }
    </style>
    </head><body>
      <div class="cabecalho">
        <h1>Relatório de Consulta CNPJ</h1>
        <p>Fonte: Receita Federal via Minha Receita (minhareceita.org) · Gerado em ${new Date().toLocaleString('pt-BR')}</p>
      </div>
      ${dadosCadastrais}${atividade}${regime}${contato}${historico}${quadroSocietario}
    </body></html>`;
}

export default function ContabilConsultaCnpj() {
  const [cnpj, setCnpj] = useState('');
  const [consultando, setConsultando] = useState(false);
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState(null);

  async function aoConsultar(evento) {
    evento.preventDefault();
    const digitos = cnpj.replace(/\D/g, '');
    if (!validarCnpj(digitos)) {
      setErro('CNPJ inválido.');
      return;
    }

    setConsultando(true);
    setErro(null);
    try {
      const resultado = await consultarCnpjCompleto(digitos);
      setDados(resultado);
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message);
      setDados(null);
    } finally {
      setConsultando(false);
    }
  }

  function aoImprimir() {
    const htmlContent = montarHtmlRelatorio(dados);
    const janela = window.open('', '_blank', 'width=900,height=700');
    if (!janela) {
      showError('Popup bloqueado! Permita popups para imprimir.');
      return;
    }
    janela.document.write(htmlContent);
    janela.document.close();
    setTimeout(() => {
      try {
        janela.focus();
        janela.print();
      } catch {
        // impressão cancelada pelo usuário -- não é erro
      }
    }, 500);
  }

  return (
    <LayoutPrincipal>
      <div className="mx-auto max-w-5xl">
        <h1 className="mb-6 text-xl font-semibold text-gray-900">Consulta CNPJ</h1>

        <form onSubmit={aoConsultar} className="mb-6 flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1">
            <label className="mb-1 block text-xs font-medium text-gray-700">CNPJ</label>
            <input
              value={cnpj}
              onChange={(e) => setCnpj(e.target.value)}
              placeholder="00.000.000/0000-00"
              className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={consultando}
            className="flex items-center gap-2 rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-40"
          >
            <Search className="h-4 w-4" />
            {consultando ? 'Consultando...' : 'Consultar'}
          </button>
          {dados && (
            <button
              type="button"
              onClick={aoImprimir}
              className="flex items-center gap-2 rounded-md border border-gray-300 bg-white px-4 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              <Printer className="h-4 w-4" />
              Imprimir relatório
            </button>
          )}
        </form>

        {erro && <p className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-700">{erro}</p>}

        {dados && (
          <div className="flex flex-col gap-4">
            <Secao titulo="Dados cadastrais">
              <Campo rotulo="Razão social" valor={dados.razao_social} />
              <Campo rotulo="Nome fantasia" valor={dados.nome_fantasia} />
              <Campo rotulo="CNPJ" valor={formatarCnpj(dados.cnpj)} />
              <Campo rotulo="Matriz/Filial" valor={dados.descricao_identificador_matriz_filial} />
              <Campo rotulo="Natureza jurídica" valor={dados.natureza_juridica} />
              <Campo rotulo="Porte" valor={dados.porte} />
              <Campo rotulo="Capital social" valor={formatarMoeda(dados.capital_social)} />
              <Campo rotulo="Início de atividade" valor={formatarData(dados.data_inicio_atividade)} />
              <Campo
                rotulo="Situação cadastral"
                valor={`${dados.descricao_situacao_cadastral} (${formatarData(dados.data_situacao_cadastral)})`}
              />
              {dados.descricao_motivo_situacao_cadastral && dados.descricao_motivo_situacao_cadastral !== 'SEM MOTIVO' && (
                <Campo rotulo="Motivo situação" valor={dados.descricao_motivo_situacao_cadastral} />
              )}
            </Secao>

            <Secao titulo="Regime tributário">
              <Campo
                rotulo="Simples Nacional"
                valor={dados.opcao_pelo_simples ? `Optante desde ${formatarData(dados.data_opcao_pelo_simples)}` : 'Não optante'}
              />
              <Campo
                rotulo="MEI"
                valor={dados.opcao_pelo_mei ? `Optante desde ${formatarData(dados.data_opcao_pelo_mei)}` : 'Não optante'}
              />
            </Secao>

            <Secao titulo="Atividade econômica">
              <Campo rotulo="CNAE principal" valor={`${dados.cnae_fiscal} - ${dados.cnae_fiscal_descricao}`} />
              {(dados.cnaes_secundarios ?? []).map((c) => (
                <Campo key={c.codigo} rotulo="CNAE secundário" valor={`${c.codigo} - ${c.descricao}`} />
              ))}
            </Secao>

            <Secao titulo="Endereço e contato">
              <Campo
                rotulo="Endereço"
                valor={[dados.logradouro, dados.numero].filter(Boolean).join(', ') || null}
              />
              <Campo rotulo="Complemento" valor={dados.complemento} />
              <Campo rotulo="Bairro" valor={dados.bairro} />
              <Campo rotulo="Cidade/UF" valor={[dados.municipio, dados.uf].filter(Boolean).join(' - ') || null} />
              <Campo rotulo="CEP" valor={dados.cep} />
              <Campo
                rotulo="Telefone"
                valor={[formatarTelefone(dados.ddd_telefone_1), formatarTelefone(dados.ddd_telefone_2)].filter(Boolean).join(' / ') || null}
              />
              <Campo rotulo="E-mail" valor={dados.email} />
            </Secao>

            {dados.regime_tributario?.length > 0 && (
              <div className="rounded-lg bg-white p-5 shadow">
                <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-gray-500">
                  Histórico de tributação (escrituração contábil)
                </h2>
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-gray-200 text-xs font-medium uppercase text-gray-500">
                    <tr>
                      <th className="px-2 py-2">Ano</th>
                      <th className="px-2 py-2">Forma de tributação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {dados.regime_tributario
                      .slice()
                      .sort((a, b) => b.ano - a.ano)
                      .map((r) => (
                        <tr key={r.ano}>
                          <td className="px-2 py-1.5">{r.ano}</td>
                          <td className="px-2 py-1.5">{r.forma_de_tributacao}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}

            {dados.qsa?.length > 0 && (
              <div className="rounded-lg bg-white p-5 shadow">
                <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-gray-500">
                  Quadro de sócios e administradores (QSA)
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-gray-200 text-xs font-medium uppercase text-gray-500">
                      <tr>
                        <th className="px-2 py-2">Nome</th>
                        <th className="px-2 py-2">Qualificação</th>
                        <th className="px-2 py-2">CPF/CNPJ</th>
                        <th className="px-2 py-2">Entrada</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {dados.qsa.map((s, indice) => (
                        <tr key={`${s.nome_socio}-${indice}`}>
                          <td className="px-2 py-1.5">{s.nome_socio}</td>
                          <td className="px-2 py-1.5">{s.qualificacao_socio}</td>
                          <td className="px-2 py-1.5">{s.cnpj_cpf_do_socio}</td>
                          <td className="px-2 py-1.5">{formatarData(s.data_entrada_sociedade)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </LayoutPrincipal>
  );
}
