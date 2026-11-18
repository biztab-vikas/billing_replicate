from fastapi import APIRouter, Depends
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User, UserITaskRole
from app.schemas import RoleAssignment, ALLOWED_ROLES
from app.bdoc.schemas import BdocRequest, bdoc_http_response, make_bdoc_header

router = APIRouter()

@router.get("/roles")
def list_supported_roles():
    return bdoc_http_response(
        make_bdoc_header("GET_ROLES"),
        [{"Roles": sorted(ALLOWED_ROLES)}],
        "Supported roles retrieved successfully",
    )

@router.post("/users/{email}/roles")
def assign_role(email: str, payload: BdocRequest, db: Session = Depends(get_db)):
    header = payload.BDOC_Request.Header
    if header.API_Name != "ASSIGN_USER_ROLE":
        return bdoc_http_response(header, [], "Header.API_Name must be ASSIGN_USER_ROLE", "422", "FAILURE")
    items = payload.BDOC_Request.Data.get("Item", [])
    if not isinstance(items, list) or not items or not isinstance(items[0], dict):
        return bdoc_http_response(header, [], "Data.Item must contain a role item", "400", "FAILURE")
    try:
        role_payload = RoleAssignment.model_validate({"role": items[0].get("Role")})
    except ValidationError:
        return bdoc_http_response(
            header,
            [],
            f"Role must be one of: {', '.join(sorted(ALLOWED_ROLES))}",
            "422",
            "FAILURE",
        )
    normalized_email = email.lower()
    user = db.get(User, normalized_email)
    if user is None:
        return bdoc_http_response(header, [], "User not found", "404", "FAILURE")
    role = role_payload.role
    assignment = db.get(UserITaskRole, (normalized_email, role))
    if assignment is None:
        db.add(UserITaskRole(user_id=normalized_email, role=role))
        db.commit()
    roles = db.scalars(
        select(UserITaskRole.role).where(UserITaskRole.user_id == normalized_email).order_by(UserITaskRole.role)
    ).all()
    return bdoc_http_response(
        header, [{"User_ID": normalized_email, "Roles": roles}], "User role assigned successfully"
    )

@router.delete("/users/{email}/roles/{role}")
def remove_role(email: str, role: str, payload: BdocRequest, db: Session = Depends(get_db)):
    header = payload.BDOC_Request.Header
    if header.API_Name != "REMOVE_USER_ROLE":
        return bdoc_http_response(header, [], "Header.API_Name must be REMOVE_USER_ROLE", "422", "FAILURE")
    normalized_email = email.lower()
    normalized_role = role.strip().lower()
    assignment = db.get(UserITaskRole, (normalized_email, normalized_role))
    if assignment is None:
        return bdoc_http_response(header, [], "Role assignment not found", "404", "FAILURE")
    db.delete(assignment)
    db.commit()
    roles = db.scalars(
        select(UserITaskRole.role).where(UserITaskRole.user_id == normalized_email).order_by(UserITaskRole.role)
    ).all()
    return bdoc_http_response(
        header, [{"User_ID": normalized_email, "Roles": roles}], "User role removed successfully"
    )
