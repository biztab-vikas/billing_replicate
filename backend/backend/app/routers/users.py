from fastapi import APIRouter, Depends
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User, UserITaskRole
from app.schemas import UserCreate
from app.bdoc.schemas import BdocRequest, bdoc_http_response, make_bdoc_header

router = APIRouter()

@router.get("/users")
def list_users(db: Session = Depends(get_db)):
    users = db.scalars(select(User).order_by(User.user_id)).all()
    items = [
        {
            "User_ID": user.user_id,
            "Roles": sorted([assignment.role for assignment in user.role_assignments]),
        }
        for user in users
    ]
    return bdoc_http_response(
        make_bdoc_header("GET_USERS"), items, "Users retrieved successfully"
    )

@router.get("/users/{email}/roles")
def get_user_roles(email: str, db: Session = Depends(get_db)):
    normalized_email = email.lower()
    header = make_bdoc_header("GET_USER_ROLES", normalized_email)
    user = db.get(User, normalized_email)
    if user is None:
        return bdoc_http_response(header, [], "User not found", "404", "FAILURE")
    roles = db.scalars(
        select(UserITaskRole.role).where(UserITaskRole.user_id == user.user_id).order_by(UserITaskRole.role)
    ).all()
    return bdoc_http_response(
        header, [{"User_ID": user.user_id, "Roles": roles}], "User roles retrieved successfully"
    )

@router.post("/users")
def create_user(payload: BdocRequest, db: Session = Depends(get_db)):
    header = payload.BDOC_Request.Header
    if header.API_Name != "CREATE_USER":
        return bdoc_http_response(header, [], "Header.API_Name must be CREATE_USER", "422", "FAILURE")
    items = payload.BDOC_Request.Data.get("Item", [])
    if not isinstance(items, list) or not items or not isinstance(items[0], dict):
        return bdoc_http_response(header, [], "Data.Item must contain a user item", "400", "FAILURE")
    try:
        user_payload = UserCreate.model_validate({"user_id": items[0].get("User_ID")})
    except ValidationError:
        return bdoc_http_response(header, [], "Data.Item[0].User_ID must be a valid email address", "422", "FAILURE")
    email = str(user_payload.user_id).lower()
    if db.get(User, email):
        return bdoc_http_response(header, [], "User already exists", "409", "FAILURE")
    db.add(User(user_id=email))
    db.commit()
    return bdoc_http_response(
        header, [{"User_ID": email, "Roles": []}], "User created successfully", "201"
    )

@router.delete("/users/{email}")
def delete_user(email: str, payload: BdocRequest, db: Session = Depends(get_db)):
    header = payload.BDOC_Request.Header
    if header.API_Name != "DELETE_USER":
        return bdoc_http_response(header, [], "Header.API_Name must be DELETE_USER", "422", "FAILURE")
    normalized_email = email.lower()
    user = db.get(User, normalized_email)
    if user is None:
        return bdoc_http_response(header, [], "User not found", "404", "FAILURE")
    db.delete(user)
    db.commit()
    return bdoc_http_response(
        header, [{"User_ID": normalized_email}], "User deleted successfully"
    )
