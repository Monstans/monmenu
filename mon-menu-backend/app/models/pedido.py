from pydantic import BaseModel, Field
from typing import List, Optional

# 1. Molde dos Adicionais (Ex: +1 Bacon)
class ItemOpcionalSchema(BaseModel):
    item_opcional_id: str
    quantidade: int = Field(default=1, gt=0, description="Quantidade deve ser maior que zero")

# 2. Molde do Item no Carrinho (Ex: 2x X-Bacon)
class ItemPedidoSchema(BaseModel):
    produto_id: str
    quantidade: int = Field(default=1, gt=0, description="Quantidade deve ser maior que zero")
    observacoes: Optional[str] = None
    opcionais: List[ItemOpcionalSchema] = []

# 3. Molde do Cliente (Fricção Zero)
class ClienteCheckoutSchema(BaseModel):
    nome: str = Field(..., min_length=2, description="Nome do cliente")
    whatsapp: str = Field(..., min_length=10, max_length=20, description="WhatsApp com DDD")
    endereco: Optional[str] = None # Pode ser nulo se for buscar na loja

# 4. Molde Principal do Pedido (O Payload do Checkout)
class PedidoCreateSchema(BaseModel):
    cliente: ClienteCheckoutSchema
    itens: List[ItemPedidoSchema]
    tipo_entrega: str = Field(..., pattern="^(DELIVERY|RETIRADA)$")
    metodo_pagamento: str = Field(..., pattern="^(PIX|CARTAO_MAQUINA|DINHEIRO)$")
    
    # A Dica de Ouro de Segurança:
    # Pedimos o total que o frontend calculou só para batermos de frente.
    # O backend NUNCA confia no preço do frontend. Nós vamos recalcular!
    total_esperado_frontend: float = Field(gt=0)

# 5. Molde de Atualização de Status (O Botão do Kanban)
class PedidoUpdateStatusSchema(BaseModel):
    status: str = Field(
        ...,
        pattern="^(PENDENTE|PREPARANDO|ENTREGA|NA_RUA|CONCLUIDO|RECUSADO|FINALIZADO|CANCELADO)$",
        description="Novo status do pedido"
    )
    entregador_id: Optional[str] = None  # preenchido quando status == ENTREGA