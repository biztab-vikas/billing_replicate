from fastapi import APIRouter
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy import text
from app.database import engine
from app.bdoc.schemas import bdoc_http_response, make_bdoc_header

router = APIRouter()

@router.get("/health")
def health():
    header = make_bdoc_header("GET_HEALTH")
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return bdoc_http_response(
            header, [{"Status": "ok", "Database": "connected"}], "Health check passed"
        )
    except SQLAlchemyError:
        return bdoc_http_response(
            header,
            [{"Status": "error", "Database": "unavailable"}],
            "Database connection is unavailable",
            "503",
            "FAILURE",
        )
