import { ReactNode } from 'react';

/**
 * Barra de ações fixa no rodapé, só no mobile (abaixo de `md`) -- no desktop os botões
 * já aparecem inline no card normal. Usar em páginas com 1 (ou poucas) ação primária que
 * precisa ficar sempre alcançável sem rolar a tela (ex: "Transmitir declaração",
 * "Emitir CCMEI"). A página que usar isto DEVE reservar espaço no fim do conteúdo
 * (`pb-24 md:pb-0` no container) pra essa barra não cobrir o último elemento.
 */
export default function BarraAcoesFixaMobile({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-10 flex gap-2 border-t bg-background p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-2px_8px_rgba(0,0,0,0.06)] md:hidden">
      {children}
    </div>
  );
}
