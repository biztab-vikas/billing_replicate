import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import Base, engine
from app.routers import health, users, roles, auth
from app.seed import seed_initial_data
from app.bdoc.schemas import bdoc_http_response, make_bdoc_header

# Create the two database tables on startup if they do not already exist.
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="iTask Role Management API",
    description="Testing backend for iTask email lookup and role assignments. No password or session management.",
    version="1.0.0",
)

# Configure allowed frontend origins in .env.
from app.config import settings
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router, prefix="/api", tags=["Health"])
app.include_router(users.router, prefix="/api", tags=["Users"])
app.include_router(roles.router, prefix="/api", tags=["Roles"])
app.include_router(auth.router, prefix="/api", tags=["Authentication"])


@app.on_event("startup")
def startup_seed():
    if os.getenv("SEED_ON_STARTUP", "true").lower() == "true":
        seed_initial_data()


@app.get("/")
def root():
    return bdoc_http_response(
        make_bdoc_header("GET_ROOT"),
        [{"Message": "iTask backend is running", "Docs": "/docs", "Health": "/api/health"}],
        "Backend information retrieved successfully",
    )
