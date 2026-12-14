from fastapi import APIRouter, Header, HTTPException
from app.core.database import supabase_db

# Criamos o roteador específico para a vitrine do cliente
router = APIRouter(prefix="/api/v1/cardapio", tags=["Vitrine e Cardápio"])

@router.get("/")
def obter_vitrine_da_loja(
    loja_id: str = Header(..., description="ID da loja que o cliente está acessando")
):
    """
    Entrega o cardápio completo (Categorias e Produtos) em milissegundos
    para o frontend montar a tela do celular do cliente.
    """
    try:
        # Busca apenas as categorias ATIVAS e, dentro delas, apenas os produtos ATIVOS.
        # O Supabase resolve esse relacionamento aninhado de forma brilhante.
        resposta = supabase_db.table("categorias") \
            .select("""
                id, 
                nome, 
                ordem_exibicao,
                produtos (
                    id, 
                    nome, 
                    descricao, 
                    preco_venda
                )
            """) \
            .eq("loja_id", loja_id) \
            .eq("ativo", True) \
            .eq("produtos.ativo", True) \
            .order("ordem_exibicao") \
            .execute()
            
        # Limpeza fina: Removemos categorias que não têm nenhum produto ativo dentro
        categorias_com_produtos = [cat for cat in resposta.data if len(cat.get("produtos", [])) > 0]

        return {
            "status": "sucesso",
            "loja_id": loja_id,
            "vitrine": categorias_com_produtos
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao montar a vitrine: {str(e)}")