from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base

class User(Base):
    __tablename__ = "users"

    # The email address itself is the user ID.
    user_id: Mapped[str] = mapped_column(String(255), primary_key=True)
    role_assignments: Mapped[list["UserITaskRole"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )

class UserITaskRole(Base):
    __tablename__ = "user_itask_role"
    __table_args__ = (UniqueConstraint("user_id", "role", name="uq_user_role"),)

    user_id: Mapped[str] = mapped_column(
        String(255), ForeignKey("users.user_id", ondelete="CASCADE"), primary_key=True
    )
    role: Mapped[str] = mapped_column(String(50), primary_key=True)
    user: Mapped[User] = relationship(back_populates="role_assignments")
