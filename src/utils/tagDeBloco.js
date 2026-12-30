// Mirror de tagDeBloco (backend contratos/dominio/contrato.ts e documentos-societarios/
// dominio/documento-societario.ts) -- `id` sem hífen e em maiúsculo porque o regex de
// renderizarTags só casa [A-Z0-9_]+ (UUID cru, minúsculo e com hífen, nunca bateria).
export function tagDeBloco(blocoId) {
  return `BLOCO_${blocoId.replace(/-/g, '').toUpperCase()}`;
}
