import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from app.core.config import settings
from app.core.database import supabase_db
from app.core.limiter import limiter

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")

from app.api import pedidos, cardapio, lojas, categorias, produtos, upload, vitrine, checkout, auth, opcionais, clientes, pagamento, erp, webhooks, horarios, agendamentos, pdv

app = FastAPI(title=settings.PROJECT_NAME, version=settings.VERSION, docs_url=None, redoc_url=None, openapi_url=None)

# 1. LIMITER
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)

# 2. CORS (Tem que ser o último a ser adicionado para executar primeiro)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "https://monmenu.com.br",
        "https://www.monmenu.com.br",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Rotas ──
app.include_router(pedidos.router)
app.include_router(cardapio.router)
app.include_router(lojas.router, prefix="/api/v1/lojas", tags=["Lojas"])
app.include_router(categorias.router, prefix="/api/v1/categorias", tags=["Categorias"])
app.include_router(produtos.router, prefix="/api/v1/produtos", tags=["Produtos"])
app.include_router(upload.router, prefix="/api/v1/upload", tags=["Upload"])
app.include_router(vitrine.router, prefix="/api/v1/vitrine", tags=["Vitrine"])
app.include_router(checkout.router, prefix="/api/v1/checkout", tags=["Checkout"])
app.include_router(auth.router, prefix="/api/v1/auth", tags=["Auth"])
app.include_router(opcionais.router, prefix="/api/v1/opcionais", tags=["Opcionais"])
app.include_router(clientes.router, prefix="/api/v1/clientes", tags=["Clientes"])
app.include_router(pagamento.router, prefix="/api/v1/pagamento", tags=["Pagamento"])
app.include_router(erp.router, prefix="/api/v1/erp", tags=["ERP"])
app.include_router(horarios.router, prefix="/api/v1/horarios", tags=["Horários"])
app.include_router(agendamentos.router, prefix="/api/v1/agendamentos", tags=["Agendamentos"])
app.include_router(webhooks.router)
app.include_router(pdv.router, prefix="/api/v1/pdv", tags=["PDV"])

@app.get("/health")
def health_check():
    return {"status": "ok"}