from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User, UserITaskRole
from app.bdoc.schemas import BdocRequest, bdoc_http_response

router = APIRouter()

@router.post("/auth/login")
def email_login(payload: BdocRequest, db: Session = Depends(get_db)):
    """BDOC V1.0 email lookup for local portal UI testing; no password/session."""
    body = payload.BDOC_Request
    header = body.Header
    if header.API_Name != "ITASK_LOGIN":
        return bdoc_http_response(header, [], "Header.API_Name must be ITASK_LOGIN", "422", "FAILURE")
    items = body.Data.get("Item", [])
    if not isinstance(items, list) or not items or not isinstance(items[0], dict):
        return bdoc_http_response(header, [], "Data.Item must contain a user item", "400", "FAILURE")
    email = str(items[0].get("User_ID") or header.User_ID or "").strip().lower()
    if not email or "@" not in email:
        return bdoc_http_response(header, [], "A valid User_ID email is required", "400", "FAILURE")
    user = db.get(User, email)
    if user is None:
        return bdoc_http_response(header, [], "User is not registered", "404", "FAILURE")
    roles = db.scalars(
        select(UserITaskRole.role).where(UserITaskRole.user_id == email).order_by(UserITaskRole.role)
    ).all()
    return bdoc_http_response(header, [{"User_ID": email, "Roles": roles}], "User roles retrieved successfully")
