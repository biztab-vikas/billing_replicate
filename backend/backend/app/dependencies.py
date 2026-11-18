from sqlalchemy.orm import Session
from app.database import get_db

# Re-export dependency to keep router imports straightforward.
__all__ = ["get_db"]
