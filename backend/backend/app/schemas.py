from pydantic import BaseModel, EmailStr, ConfigDict, field_validator

ALLOWED_ROLES = {"candidate", "reviewer", "contributor", "owner"}

class UserCreate(BaseModel):
    user_id: EmailStr

class UserResponse(BaseModel):
    user_id: str
    roles: list[str]
    model_config = ConfigDict(from_attributes=True)

class RoleAssignment(BaseModel):
    role: str

    @field_validator("role")
    @classmethod
    def validate_role(cls, value: str):
        normalized = value.strip().lower()
        if normalized not in ALLOWED_ROLES:
            raise ValueError(f"Role must be one of: {', '.join(sorted(ALLOWED_ROLES))}")
        return normalized

class RoleListResponse(BaseModel):
    user_id: str
    roles: list[str]
