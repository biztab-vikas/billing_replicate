import os
from dataclasses import dataclass
from dotenv import load_dotenv

load_dotenv()

def _csv(value: str):
    return [item.strip() for item in value.split(",") if item.strip()]

@dataclass
class Settings:
    database_url: str = os.getenv(
        "DATABASE_URL",
        "postgresql+psycopg://postgres:postgres@localhost:5432/itask_db",
    )
    cors_origins: list[str] = None

settings = Settings()
settings.cors_origins = _csv(os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"))
