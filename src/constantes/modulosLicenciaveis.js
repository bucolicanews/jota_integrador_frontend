// Mesmo catálogo de MODULOS_LICENCIAVEIS do backend (src/planos/dominio/plano.ts -- antes
// vivia em pacotes-modulos/, sistema eliminado em 2026-10-26). Usado em AdminPlanos.tsx
// (os módulos marcados no plano de crédito SERPRO liberam de verdade via assinatura ativa).
export const MODULOS_DISPONIVEIS = [
  { valor: 'contratos', rotulo: 'Contratos' },
  { valor: 'documentos_societarios', rotulo: 'Documentos Societários' },
  { valor: 'conciliacao_bancaria', rotulo: 'Conciliação Bancária' },
  { valor: 'protocolos', rotulo: 'Protocolos' },
  { valor: 'bancos', rotulo: 'Bancos' },
  { valor: 'relatorios', rotulo: 'Relatórios' },
  // "fiscal" continua sendo o pré-requisito real (certificado/procuração, backend) --
  // marque sempre junto de pelo menos uma das granulares abaixo, senão o plano não libera
  // nada (ver comentário em plano.ts). As granulares (2026-12-18) decidem qual item do
  // MenuLateral.tsx aparece.
  { valor: 'fiscal', rotulo: 'Fiscal - Certificado/Procuração (pré-requisito)' },
  { valor: 'fiscal_basico', rotulo: 'Fiscal - Básico (CCMEI)' },
  { valor: 'fiscal_pgmei', rotulo: 'Fiscal - PGMEI (DAS do MEI)' },
  { valor: 'fiscal_pgdas', rotulo: 'Fiscal - PGDAS-D' },
  { valor: 'fiscal_caixa_postal', rotulo: 'Fiscal - Caixa Postal' },
  { valor: 'fiscal_completo', rotulo: 'Fiscal - Completo (DCTFWeb, DAS, Consultas, DEFIS, NFS-e)' },
  // Só gate pra EMPRESARIO_DONO/OPERADOR_EMPRESA (visão empresa) -- contador/admin usam o
  // mesmo item de menu pro PRÓPRIO time, nunca depende de módulo de empresa-cliente nenhuma.
  { valor: 'ponto_eletronico', rotulo: 'Ponto Eletrônico' },
  { valor: 'usuarios', rotulo: 'Gerenciar Usuários' },
  { valor: 'clientes', rotulo: 'Clientes' },
  { valor: 'fornecedores', rotulo: 'Fornecedores' },
  { valor: 'historicos', rotulo: 'Históricos' },
  { valor: 'lancamentos', rotulo: 'Lançamentos' },
  { valor: 'contas_a_pagar', rotulo: 'Contas a Pagar' },
  { valor: 'contas_a_receber', rotulo: 'Contas a Receber' },
  { valor: 'plano_contas', rotulo: 'Plano de Contas' },
  { valor: 'tarefas', rotulo: 'Tarefas (quadro Kanban)' },
  // Fiscal/Contábil/Contribuições juntos numa chave só (decisão 2026-12-01).
  { valor: 'sped', rotulo: 'SPED (Fiscal/Contábil/Contribuições)' },
];
