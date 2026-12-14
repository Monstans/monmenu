import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface CartItem {
  cartItemId?: string;
  id: string;
  nome: string;
  preco_venda: number;   // preço final (base + opcionais) — para exibição
  preco_extra?: number;  // só o valor dos opcionais adicionados
  imagem_url?: string | null;
  quantidade: number;
  observacoes?: string;
  prazo_producao_dias?: number | null;
  cor_tamanho?: string;  // usado por lojas vitrine_digital (ex: "Azul / M")
}

interface CartStore {
  itens: CartItem[];
  lojaId: string | null;
  adicionarItem: (item: CartItem) => void;
  removerItem: (cartItemId: string) => void;
  alterarQuantidade: (cartItemId: string, novaQuantidade: number) => void;
  limparCarrinho: () => void;
  setLoja: (id: string) => void;
  totalItens: () => number;
  valorTotal: () => number;
}

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      itens: [],
      lojaId: null,

      // Troca de loja — limpa o carrinho automaticamente
      setLoja: (id) => set((state) => {
        if (state.lojaId !== id) {
          return { lojaId: id, itens: [] }
        }
        return state
      }),

      adicionarItem: (novoItem) => set((state) => {
        const itemExistenteIndex = state.itens.findIndex(
          (i) => i.id === novoItem.id &&
                 i.observacoes === novoItem.observacoes &&
                 i.cor_tamanho === novoItem.cor_tamanho
        );

        if (itemExistenteIndex !== -1) {
          const novosItens = [...state.itens];
          novosItens[itemExistenteIndex].quantidade += novoItem.quantidade;
          return { itens: novosItens };
        }

        const itemComIdUnico = {
          ...novoItem,
          cartItemId: Date.now().toString() + Math.random().toString(36).substring(2, 9)
        };
        return { itens: [...state.itens, itemComIdUnico] };
      }),

      removerItem: (cartItemId) => set((state) => ({
        itens: state.itens.filter((i) => i.cartItemId !== cartItemId)
      })),

      alterarQuantidade: (cartItemId, novaQuantidade) => set((state) => ({
        itens: state.itens.map((i) =>
          i.cartItemId === cartItemId
            ? { ...i, quantidade: novaQuantidade }
            : i
        )
      })),

      limparCarrinho: () => set({ itens: [] }),

      totalItens: () => get().itens.length,

      valorTotal: () => get().itens.reduce((total, item) => total + (item.preco_venda * item.quantidade), 0),
    }),
    {
      name: 'monmenu-cart-storage',
    }
  )
)
