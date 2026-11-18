from sqlalchemy.orm import Session
from app.database import SessionLocal
from app.models import User, UserITaskRole

INITIAL_USERS = {
    "someswar@biztab.ai": ["contributor", "reviewer", "owner"],
    "suchith@gmail.com": ["reviewer"],
    "vikas@gmail.com": ["contributor"],
    "sadhvika@gmail.com": ["owner"],
}

def seed_initial_data():
    """Seed four UI test users and add/update only the configured role assignments."""
    db: Session = SessionLocal()
    try:
        for email, roles in INITIAL_USERS.items():
            user = db.get(User, email)
            if user is None:
                user = User(user_id=email)
                db.add(user)
                db.flush()
            # Keep test assignments aligned with the latest iTask UI role codes.
            for assignment in list(user.role_assignments):
                if assignment.role not in roles:
                    db.delete(assignment)
            for role in roles:
                if db.get(UserITaskRole, (email, role)) is None:
                    db.add(UserITaskRole(user_id=email, role=role))
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
