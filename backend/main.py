"""Merged FastAPI app for Family Expense Tracker (auth, expenses, incomes, investments, budgets, summary).

Run with:  uvicorn main:app
"""
import hashlib
import hmac
import logging
import os
import secrets
import smtplib
from calendar import monthrange
from datetime import date, datetime, timedelta, timezone
from email.message import EmailMessage
from typing import Literal, Optional

from fastapi import BackgroundTasks, Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from jose import JWTError, jwt
from pwdlib import PasswordHash
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import Date, DateTime, ForeignKey, Index, Numeric, String, create_engine, func, inspect, text
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, relationship, sessionmaker

DATABASE_URL = os.environ["DATABASE_URL"]
JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALGORITHM = "HS256"
TOKEN_MINUTES = 60 * 24 * 7
RESET_MINUTES = 60
# Password reset email. APP_URL is the address people open the app at; it goes into the emailed link.
APP_URL = os.getenv("APP_URL", "http://localhost:8080").rstrip("/")
SMTP_HOST = os.getenv("SMTP_HOST")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD")
SMTP_FROM = os.getenv("SMTP_FROM") or SMTP_USER

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
password_hash = PasswordHash.recommended()
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


# ---------- Tables ----------
class Base(DeclarativeBase):
    pass


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Household(Base):  # one sign-up creates one household; all money records belong to one
    __tablename__ = "households"
    id: Mapped[int] = mapped_column(primary_key=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class User(Base):  # a household member; only those with a password can sign in
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    household_id: Mapped[int] = mapped_column(ForeignKey("households.id"))
    username: Mapped[str] = mapped_column(String(80))  # the member's display name
    email: Mapped[str | None] = mapped_column(String(255), unique=True)
    password: Mapped[str | None] = mapped_column(String(255))
    is_owner: Mapped[bool] = mapped_column(default=False)  # the person who signed the household up
    is_coowner: Mapped[bool] = mapped_column(default=False, server_default=text("false"))
    removed_at: Mapped[datetime | None] = mapped_column(DateTime)  # removed members keep their history
    expenses: Mapped[list["Expense"]] = relationship(back_populates="payer")


Index("uq_member_name", User.household_id, func.lower(User.username), unique=True)


class PasswordReset(Base):
    __tablename__ = "password_resets"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(DateTime)
    used_at: Mapped[datetime | None] = mapped_column(DateTime)


class Expense(Base):
    __tablename__ = "expenses"
    id: Mapped[int] = mapped_column(primary_key=True)
    household_id: Mapped[int] = mapped_column(ForeignKey("households.id"), index=True)
    amount: Mapped[float] = mapped_column(Numeric(12, 2))
    category: Mapped[str] = mapped_column(String(80), index=True)  # "Group > Subcategory"
    description: Mapped[str] = mapped_column(String(250), default="")
    expense_date: Mapped[date] = mapped_column(Date, index=True)
    paid_by_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=lambda: datetime.now(timezone.utc).replace(tzinfo=None)
    )
    payer: Mapped[User] = relationship(back_populates="expenses")


class Income(Base):
    __tablename__ = "incomes"
    id: Mapped[int] = mapped_column(primary_key=True)
    household_id: Mapped[int] = mapped_column(ForeignKey("households.id"), index=True)
    amount: Mapped[float] = mapped_column(Numeric(12, 2))
    source: Mapped[str] = mapped_column(String(80))
    description: Mapped[str] = mapped_column(String(250), default="")
    income_date: Mapped[date] = mapped_column(Date, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))


class Investment(Base):
    __tablename__ = "investments"
    id: Mapped[int] = mapped_column(primary_key=True)
    household_id: Mapped[int] = mapped_column(ForeignKey("households.id"), index=True)
    amount: Mapped[float] = mapped_column(Numeric(12, 2))
    asset_type: Mapped[str] = mapped_column(String(80))
    description: Mapped[str] = mapped_column(String(250), default="")  # ticker or fund name
    invest_date: Mapped[date] = mapped_column(Date, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))


class Budget(Base):
    __tablename__ = "budgets"
    household_id: Mapped[int] = mapped_column(ForeignKey("households.id"), primary_key=True)
    category: Mapped[str] = mapped_column(String(80), primary_key=True)  # group name or "Total"
    monthly_limit: Mapped[float] = mapped_column(Numeric(12, 2))


# ---------- Schemas ----------
Amount = Field(gt=0, le=1_000_000)


class ExpenseIn(BaseModel):
    amount: float = Amount
    category: str = Field(min_length=1, max_length=80)
    description: str = Field(default="", max_length=250)
    expense_date: date
    paid_by_user_id: int


class IncomeIn(BaseModel):
    amount: float = Amount
    source: str = Field(min_length=1, max_length=80)
    description: str = Field(default="", max_length=250)
    income_date: date
    user_id: int


class InvestmentIn(BaseModel):
    amount: float = Amount
    asset_type: str = Field(min_length=1, max_length=80)
    description: str = Field(default="", max_length=250)
    invest_date: date
    user_id: int


class ExpenseOut(ExpenseIn):
    id: int
    model_config = ConfigDict(from_attributes=True)


class IncomeOut(IncomeIn):
    id: int
    model_config = ConfigDict(from_attributes=True)


class InvestmentOut(InvestmentIn):
    id: int
    model_config = ConfigDict(from_attributes=True)


class BudgetItem(BaseModel):
    category: str = Field(min_length=1, max_length=80)
    monthly_limit: float = Field(ge=0, le=10_000_000)
    model_config = ConfigDict(from_attributes=True)


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


Name = Field(min_length=1, max_length=80)
Email = Field(max_length=255, pattern=r"^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$")
Password = Field(min_length=8, max_length=128)


class SignUpIn(BaseModel):
    name: str = Name
    email: str = Email
    password: str = Password


class AccountIn(BaseModel):
    name: str = Name
    email: str = Email
    current_password: str = Field(max_length=128)
    new_password: str | None = Field(default=None, min_length=8, max_length=128)


class MemberIn(BaseModel):
    name: str = Name
    email: str | None = Field(default=None, max_length=255, pattern=r"^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$")
    password: str | None = Field(default=None, min_length=8, max_length=128)
    role: Literal["member", "coowner"] | None = None  # None leaves the role as it is


class ForgotIn(BaseModel):
    email: str = Email


class ResetIn(BaseModel):
    token: str = Field(max_length=200)
    password: str = Password


# ---------- Auth & DB ----------
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def password_version(user: User) -> str:
    """Changes with the password, which ends every session that was signed in with the old one."""
    return hmac.new(JWT_SECRET.encode(), (user.password or "").encode(), hashlib.sha256).hexdigest()[:16]


def create_token(user: User) -> str:
    expires = datetime.now(timezone.utc) + timedelta(minutes=TOKEN_MINUTES)
    claims = {"sub": str(user.id), "pv": password_version(user), "exp": expires}
    return jwt.encode(claims, JWT_SECRET, algorithm=JWT_ALGORITHM)


def current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired login",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = int(payload["sub"])
    except (JWTError, ValueError, KeyError):
        raise error
    user = db.get(User, user_id)
    if not user or not user.password or user.removed_at or payload.get("pv") != password_version(user):
        raise error
    return user


app = FastAPI(title="Family Expense Tracker API", version="2.0.0")

ui_origin = os.getenv("UI_ORIGIN", "http://localhost:8501")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[ui_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


RECORD_TABLES = ["expenses", "incomes", "investments", "budgets", "loans"]


def upgrade_database(conn):
    """Moves a database from the fixed two-user version into one household. Runs once."""
    if "household_id" in {column["name"] for column in inspect(conn).get_columns("users")}:
        return

    def run(sql: str, **params):
        return conn.execute(text(sql), params)

    run("ALTER TABLE users ADD COLUMN household_id INTEGER REFERENCES households(id), "
        "ADD COLUMN email VARCHAR(255), ADD COLUMN is_owner BOOLEAN NOT NULL DEFAULT false, "
        "ADD COLUMN removed_at TIMESTAMP, ALTER COLUMN password DROP NOT NULL")
    run("ALTER TABLE users ADD CONSTRAINT users_email_key UNIQUE (email)")
    run("DROP INDEX IF EXISTS ix_users_username")  # names now only need to be unique within a household
    for table in RECORD_TABLES:
        run(f"ALTER TABLE {table} ADD COLUMN IF NOT EXISTS household_id INTEGER REFERENCES households(id)")

    if run("SELECT 1 FROM users LIMIT 1").first():
        household = run("INSERT INTO households (created_at) VALUES (:now) RETURNING id", now=utcnow()).scalar_one()
        run("UPDATE users SET household_id = :h, username = upper(left(username, 1)) || substr(username, 2)", h=household)
        run("UPDATE users SET is_owner = true WHERE id = (SELECT min(id) FROM users)")  # the first account
        for table in RECORD_TABLES:
            run(f"UPDATE {table} SET household_id = :h", h=household)
        if inspect(conn).has_table("user_emails"):  # written by an earlier build that stored emails separately
            run("UPDATE users SET email = lower(e.email) FROM user_emails e WHERE e.user_id = users.id")

    run("CREATE UNIQUE INDEX uq_member_name ON users (household_id, lower(username))")
    run("ALTER TABLE users ALTER COLUMN household_id SET NOT NULL")
    for table in RECORD_TABLES:
        run(f"ALTER TABLE {table} ALTER COLUMN household_id SET NOT NULL")
    run("ALTER TABLE budgets DROP CONSTRAINT budgets_pkey, ADD PRIMARY KEY (household_id, category)")
    for table in ["expenses", "incomes", "investments", "loans"]:
        run(f"CREATE INDEX IF NOT EXISTS ix_{table}_household_id ON {table} (household_id)")


@app.on_event("startup")
def startup():
    with engine.begin() as conn:  # one transaction: if any step fails, nothing changes
        Base.metadata.create_all(bind=conn)  # creates missing tables
        upgrade_database(conn)
        conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS is_coowner BOOLEAN NOT NULL DEFAULT false"))


@app.get("/health")
def health():
    return {"status": "ok"}


def clean_name(db: Session, name: str, household_id: int | None, ignore_id: int = 0) -> str:
    name = " ".join(name.split())
    if not name or name.lower() == "everyone":
        raise HTTPException(400, "Choose a different name")
    if household_id and db.query(User).filter(
        User.household_id == household_id, func.lower(User.username) == name.lower(), User.id != ignore_id
    ).first():
        raise HTTPException(400, "Someone in your household already has that name")
    return name


def clean_email(db: Session, email: str, ignore_id: int = 0) -> str:
    email = email.lower()
    if db.query(User).filter(User.email == email, User.id != ignore_id).first():
        raise HTTPException(400, "That email is already used by another account")
    return email


@app.post("/auth/register", response_model=Token, status_code=201)
def sign_up(payload: SignUpIn, db: Session = Depends(get_db)):
    """Anyone can sign up. Each sign-up starts a new, separate household."""
    email = clean_email(db, payload.email)
    name = clean_name(db, payload.name, None)
    household = Household()
    db.add(household)
    db.flush()
    user = User(household_id=household.id, username=name, email=email, is_owner=True,
                password=password_hash.hash(payload.password))
    db.add(user)
    db.commit()
    return Token(access_token=create_token(user))


@app.post("/auth/login", response_model=Token)
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    """The form's "username" field holds the email address."""
    typed = form.username.strip().lower()
    user = db.query(User).filter(User.email == typed).first()
    if not user:  # accounts from before email sign-in use their old username until they add an email
        user = db.query(User).filter(User.email.is_(None), User.password.is_not(None),
                                     func.lower(User.username) == typed).first()
    if not user or not user.password or not password_hash.verify(form.password, user.password):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    return Token(access_token=create_token(user))


@app.get("/auth/me")
def my_account(user: User = Depends(current_user)):
    return {"id": user.id, "name": user.username, "email": user.email or "", "is_owner": user.is_owner,
            "can_manage": can_manage(user)}


@app.put("/auth/me", response_model=Token)
def update_account(payload: AccountIn, db: Session = Depends(get_db), user: User = Depends(current_user)):
    # 400 rather than 401, so a mistyped password does not sign the user out
    if not password_hash.verify(payload.current_password, user.password):
        raise HTTPException(400, "Current password is incorrect")
    email = clean_email(db, payload.email, ignore_id=user.id)
    user.username = clean_name(db, payload.name, user.household_id, ignore_id=user.id)
    if payload.new_password or email != user.email:
        db.query(PasswordReset).filter_by(user_id=user.id).delete()  # outstanding links stop working
    user.email = email
    if payload.new_password:
        user.password = password_hash.hash(payload.new_password)
    db.commit()
    return Token(access_token=create_token(user))


# ---------- Password reset by email ----------
def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def send_email(email: str, subject: str, body: str):
    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = SMTP_FROM
    message["To"] = email
    message.set_content(body)
    try:
        smtp_class = smtplib.SMTP_SSL if SMTP_PORT == 465 else smtplib.SMTP
        with smtp_class(SMTP_HOST, SMTP_PORT, timeout=20) as smtp:
            if SMTP_PORT != 465:
                smtp.starttls()
            if SMTP_USER:
                smtp.login(SMTP_USER, SMTP_PASSWORD)
            smtp.send_message(message)
    except Exception:
        logging.getLogger("uvicorn.error").exception("Could not send email")


def send_reset_email(email: str, name: str, link: str):
    send_email(email, "Reset your Family Finance password",
               f"Hello {name},\n\nOpen this link to choose a new password. "
               f"It works once and expires in 1 hour.\n\n{link}\n\n"
               "If you did not ask for this, ignore this email.")


@app.post("/auth/forgot")
def forgot_password(payload: ForgotIn, tasks: BackgroundTasks, db: Session = Depends(get_db)):
    if not SMTP_HOST or not SMTP_FROM:
        raise HTTPException(503, "Email is not set up on this server")
    user = db.query(User).filter(User.email == payload.email.lower(), User.removed_at.is_(None)).first()
    if user:
        recent = utcnow() - timedelta(minutes=1)  # one email a minute for each account
        if not db.query(PasswordReset).filter(PasswordReset.user_id == user.id, PasswordReset.created_at > recent).first():
            token = secrets.token_urlsafe(32)
            db.query(PasswordReset).filter_by(user_id=user.id).delete()  # only the newest link works
            db.add(PasswordReset(token_hash=token_hash(token), user_id=user.id,
                                 expires_at=utcnow() + timedelta(minutes=RESET_MINUTES)))
            db.commit()
            # The token sits after "#", so it never reaches the web server's logs
            tasks.add_task(send_reset_email, user.email, user.username, f"{APP_URL}/#reset={token}")
    # The same answer either way, so this cannot be used to find out who has an account
    return {"message": "If that email belongs to an account, a reset link is on its way."}


@app.post("/auth/reset")
def reset_password(payload: ResetIn, db: Session = Depends(get_db)):
    reset = db.get(PasswordReset, token_hash(payload.token), with_for_update=True)
    if not reset or reset.used_at or reset.expires_at < utcnow():
        raise HTTPException(400, "This reset link is invalid or has expired")
    user = db.get(User, reset.user_id)
    user.password = password_hash.hash(payload.password)
    reset.used_at = utcnow()
    db.commit()
    return {"message": "Password changed. Sign in with your new password."}


# ---------- Household members ----------
def can_manage(user: User) -> bool:
    return user.is_owner or user.is_coowner


def require_manager(user: User = Depends(current_user)) -> User:
    if not can_manage(user):
        raise HTTPException(403, "Only an owner or co-owner can manage members")
    return user


def find_member(db: Session, member_id: int, manager: User) -> User:
    member = db.get(User, member_id)
    if not member or member.household_id != manager.household_id or member.removed_at:
        raise HTTPException(404, "Member not found")
    return member


def give_login(db: Session, member: User, payload: MemberIn):
    """An email lets a member sign in, with the password given here or one they set from "Forgot password"."""
    if payload.password and not payload.email:
        raise HTTPException(400, "Enter an email to go with the password")
    if payload.email:
        member.email = clean_email(db, payload.email, ignore_id=member.id or 0)
    if payload.password:
        member.password = password_hash.hash(payload.password)


def set_role(member: User, role: str | None):
    if role:
        member.is_coowner = role == "coowner"
    if member.is_coowner and not member.email:
        raise HTTPException(400, "A co-owner needs an email so that they can sign in")


def send_invite(db: Session, member: User, inviter: User, tasks: BackgroundTasks) -> str:
    """Emails a new sign-in, and returns what happened so the screen can say so."""
    if not SMTP_HOST or not SMTP_FROM:
        return "Saved. Email is not set up on this server, so no invitation was sent."
    if member.password:  # the password itself is never emailed
        body = (f"Sign in at {APP_URL} with this email address. "
                f"{inviter.username} will give you your password.")
    else:
        token = secrets.token_urlsafe(32)
        db.query(PasswordReset).filter_by(user_id=member.id).delete()
        db.add(PasswordReset(token_hash=token_hash(token), user_id=member.id,
                             expires_at=utcnow() + timedelta(minutes=RESET_MINUTES)))
        db.commit()
        body = (f"Choose your password with this link. It works once and expires in 1 hour:\n\n"
                f"{APP_URL}/#reset={token}\n\nAfter that, use \"Forgot password?\" at {APP_URL}.")
    role = "a co-owner" if member.is_coowner else "a member"
    text_body = f"Hello {member.username},\n\n{inviter.username} added you to their household as {role}.\n\n{body}"
    tasks.add_task(send_email, member.email, "You have been added to Family Finance", text_body)
    return f"Saved. An invitation is on its way to {member.email}."


def member_out(member: User) -> dict:
    return {"id": member.id, "username": member.username, "email": member.email or "", "is_owner": member.is_owner,
            "is_coowner": member.is_coowner,
            "has_password": bool(member.password), "removed": member.removed_at is not None}


@app.get("/users")
def users(db: Session = Depends(get_db), user: User = Depends(current_user)):
    query = db.query(User).filter(User.household_id == user.household_id)
    return [member_out(m) for m in query.order_by(User.id).all()]


@app.post("/users", status_code=201)
def add_member(payload: MemberIn, tasks: BackgroundTasks, db: Session = Depends(get_db),
               manager: User = Depends(require_manager)):
    name = " ".join(payload.name.split())
    # Adding a removed member's name brings them back, together with their history
    member = db.query(User).filter(User.household_id == manager.household_id, User.removed_at.is_not(None),
                                   func.lower(User.username) == name.lower()).first()
    if member:
        member.removed_at = None
    else:
        member = User(household_id=manager.household_id, username=clean_name(db, name, manager.household_id))
    give_login(db, member, payload)
    set_role(member, payload.role or "member")
    db.add(member)
    db.commit()
    notice = send_invite(db, member, manager, tasks) if member.email else None
    return {**member_out(member), "notice": notice}


@app.put("/users/{member_id}")
def update_member(member_id: int, payload: MemberIn, tasks: BackgroundTasks, db: Session = Depends(get_db),
                  manager: User = Depends(require_manager)):
    member = find_member(db, member_id, manager)
    if member.is_owner and member.id != manager.id:
        raise HTTPException(403, "Only the owner can change the owner")
    if member.is_owner and payload.role:
        raise HTTPException(400, "The owner's role cannot be changed")
    member.username = clean_name(db, payload.name, manager.household_id, ignore_id=member.id)
    old_email = member.email
    if payload.email or payload.password:
        if member.password:  # their login is theirs: they change it under "My account"
            raise HTTPException(400, "This member already signs in, so only they can change their login")
        db.query(PasswordReset).filter_by(user_id=member.id).delete()
        give_login(db, member, payload)
    set_role(member, payload.role)
    db.commit()
    notice = send_invite(db, member, manager, tasks) if member.email and member.email != old_email else None
    return {**member_out(member), "notice": notice}


@app.delete("/users/{member_id}")
def remove_member(member_id: int, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    member = find_member(db, member_id, manager)
    if member.is_owner:
        raise HTTPException(400, "The household owner cannot be removed")
    if member.id == manager.id:
        raise HTTPException(400, "You cannot remove yourself")
    db.query(PasswordReset).filter_by(user_id=member.id).delete()
    # The row stays so that their records keep a name; the login goes
    member.removed_at, member.email, member.password, member.is_coowner = utcnow(), None, None, False
    db.commit()
    return {"deleted": True}


# ---------- Expenses, income, investments ----------
def add_months(day: date, count: int) -> date:
    year, month = divmod(day.year * 12 + day.month - 1 + count, 12)
    return date(year, month + 1, min(day.day, monthrange(year, month + 1)[1]))


def month_bounds(month: str):
    try:
        start = date.fromisoformat(month + "-01")
    except ValueError:
        raise HTTPException(400, "month must be YYYY-MM")
    return start, add_months(start, 1)


def check_member(db: Session, member_id: int, user: User):
    member = db.get(User, member_id)
    if not member or member.household_id != user.household_id:
        raise HTTPException(400, "Unknown person")


def register(path: str, model, schema_in, schema_out, date_field: str, user_field: str):
    """List, add, update, and delete routes shared by expenses, incomes, and investments."""
    column = getattr(model, date_field)

    def find(db: Session, item_id: int, user: User):
        item = db.get(model, item_id)
        if not item or item.household_id != user.household_id:
            raise HTTPException(404, "Record not found")
        return item

    @app.get(path, response_model=list[schema_out])
    def list_items(
        month: Optional[str] = None,
        start: Optional[date] = None,
        end: Optional[date] = None,
        db: Session = Depends(get_db),
        user: User = Depends(current_user),
    ):
        query = db.query(model).filter(model.household_id == user.household_id)
        if month:
            first, after = month_bounds(month)
            query = query.filter(column >= first, column < after)
        if start:
            query = query.filter(column >= start)
        if end:
            query = query.filter(column <= end)
        return query.order_by(column.desc(), model.id.desc()).all()

    @app.post(path, response_model=list[schema_out], status_code=201)
    def add_item(
        payload: schema_in,
        repeat_months: int = Query(1, ge=1, le=36),
        db: Session = Depends(get_db),
        user: User = Depends(current_user),
    ):
        check_member(db, getattr(payload, user_field), user)
        first = getattr(payload, date_field)
        items = [
            model(**{**payload.model_dump(), date_field: add_months(first, i)}, household_id=user.household_id)
            for i in range(repeat_months)
        ]
        db.add_all(items)
        db.commit()
        for item in items:
            db.refresh(item)
        return items

    @app.put(path + "/{item_id}", response_model=schema_out)
    def update_item(
        item_id: int,
        payload: schema_in,
        db: Session = Depends(get_db),
        user: User = Depends(current_user),
    ):
        item = find(db, item_id, user)
        check_member(db, getattr(payload, user_field), user)
        for key, value in payload.model_dump().items():
            setattr(item, key, value)
        db.commit()
        db.refresh(item)
        return item

    @app.delete(path + "/{item_id}")
    def delete_item(item_id: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
        db.delete(find(db, item_id, user))
        db.commit()
        return {"deleted": True}


register("/expenses", Expense, ExpenseIn, ExpenseOut, "expense_date", "paid_by_user_id")
register("/incomes", Income, IncomeIn, IncomeOut, "income_date", "user_id")
register("/investments", Investment, InvestmentIn, InvestmentOut, "invest_date", "user_id")


# ---------- Budgets & summary ----------
def household_budgets(db: Session, user: User):
    return db.query(Budget).filter_by(household_id=user.household_id).all()


@app.get("/budgets", response_model=list[BudgetItem])
def list_budgets(db: Session = Depends(get_db), user: User = Depends(current_user)):
    return household_budgets(db, user)


@app.put("/budgets", response_model=list[BudgetItem])
def save_budgets(
    items: list[BudgetItem],
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
):
    for item in items:
        row = db.get(Budget, (user.household_id, item.category))
        if item.monthly_limit == 0:  # zero means "no limit"
            if row:
                db.delete(row)
        elif row:
            row.monthly_limit = item.monthly_limit
        else:
            db.add(Budget(household_id=user.household_id, **item.model_dump()))
        db.flush()
    db.commit()
    return household_budgets(db, user)


@app.get("/summary")
def summary(month: str, db: Session = Depends(get_db), user: User = Depends(current_user)):
    start, end = month_bounds(month)
    in_month = (Expense.household_id == user.household_id, Expense.expense_date >= start, Expense.expense_date < end)
    rows = (
        db.query(Expense.category, func.sum(Expense.amount))
        .filter(*in_month)
        .group_by(Expense.category)
        .all()
    )
    by_person = (
        db.query(User.username, func.sum(Expense.amount))
        .join(Expense, Expense.paid_by_user_id == User.id)
        .filter(*in_month)
        .group_by(User.username)
        .all()
    )
    return {
        "month": month,
        "total": sum(float(total or 0) for _, total in rows),
        "by_category": [{"category": c, "total": float(t or 0)} for c, t in rows],
        "by_person": [{"username": u, "total": float(t or 0)} for u, t in by_person],
    }


# =============== Added: money lent and borrowed ===============
class Loan(Base):
    __tablename__ = "loans"
    id: Mapped[int] = mapped_column(primary_key=True)
    household_id: Mapped[int] = mapped_column(ForeignKey("households.id"), index=True)
    direction: Mapped[str] = mapped_column(String(10))  # "lent" or "borrowed"
    counterparty: Mapped[str] = mapped_column(String(80))  # the friend, relative or bank
    amount: Mapped[float] = mapped_column(Numeric(12, 2))
    description: Mapped[str] = mapped_column(String(250), default="")
    loan_date: Mapped[date] = mapped_column(Date, index=True)
    due_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    repayments: Mapped[list["Repayment"]] = relationship(cascade="all, delete-orphan",
                                                         order_by="Repayment.paid_date")


class Repayment(Base):
    __tablename__ = "repayments"
    id: Mapped[int] = mapped_column(primary_key=True)
    loan_id: Mapped[int] = mapped_column(ForeignKey("loans.id"), index=True)
    amount: Mapped[float] = mapped_column(Numeric(12, 2))
    paid_date: Mapped[date] = mapped_column(Date)


# ---------- Money lent and borrowed ----------
class LoanIn(BaseModel):
    direction: str = Field(pattern="^(lent|borrowed)$")
    counterparty: str = Field(min_length=1, max_length=80)
    amount: float = Field(gt=0, le=10000000)
    description: str = Field(default="", max_length=250)
    loan_date: date
    due_date: date | None = None
    user_id: int


class RepaymentIn(BaseModel):
    amount: float = Field(gt=0, le=10000000)
    paid_date: date


class RepaymentOut(RepaymentIn):
    id: int
    model_config = ConfigDict(from_attributes=True)


class LoanOut(LoanIn):
    id: int
    repayments: list[RepaymentOut] = []
    model_config = ConfigDict(from_attributes=True)


def find_loan(db: Session, loan_id: int, user: User, lock: bool = False) -> Loan:
    loan = db.get(Loan, loan_id, with_for_update=lock)
    if not loan or loan.household_id != user.household_id:
        raise HTTPException(404, "Record not found")
    return loan


def repaid(loan: Loan) -> float:
    return round(sum(float(r.amount) for r in loan.repayments), 2)


@app.get("/loans", response_model=list[LoanOut])
def list_loans(db: Session = Depends(get_db), user: User = Depends(current_user)):
    query = db.query(Loan).filter(Loan.household_id == user.household_id)
    return query.order_by(Loan.loan_date.desc(), Loan.id.desc()).all()


@app.post("/loans", response_model=LoanOut, status_code=201)
def add_loan(payload: LoanIn, db: Session = Depends(get_db), user: User = Depends(current_user)):
    check_member(db, payload.user_id, user)
    loan = Loan(**payload.model_dump(), household_id=user.household_id)
    db.add(loan)
    db.commit()
    db.refresh(loan)
    return loan


@app.put("/loans/{loan_id}", response_model=LoanOut)
def update_loan(loan_id: int, payload: LoanIn, db: Session = Depends(get_db),
                user: User = Depends(current_user)):
    loan = find_loan(db, loan_id, user, lock=True)
    check_member(db, payload.user_id, user)
    if round(payload.amount, 2) < repaid(loan):
        raise HTTPException(400, "Amount is less than what has already been repaid")
    for key, value in payload.model_dump().items():
        setattr(loan, key, value)
    db.commit()
    db.refresh(loan)
    return loan


@app.delete("/loans/{loan_id}")
def delete_loan(loan_id: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    db.delete(find_loan(db, loan_id, user))
    db.commit()
    return {"deleted": True}


@app.post("/loans/{loan_id}/repayments", response_model=LoanOut, status_code=201)
def add_repayment(loan_id: int, payload: RepaymentIn, db: Session = Depends(get_db),
                  user: User = Depends(current_user)):
    loan = find_loan(db, loan_id, user, lock=True)
    if round(repaid(loan) + payload.amount, 2) > round(float(loan.amount), 2):
        raise HTTPException(400, "That is more than the amount still owed")
    loan.repayments.append(Repayment(**payload.model_dump()))
    db.commit()
    db.refresh(loan)
    return loan


@app.delete("/repayments/{repayment_id}")
def delete_repayment(repayment_id: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    item = db.get(Repayment, repayment_id)
    if not item:
        raise HTTPException(404, "Record not found")
    find_loan(db, item.loan_id, user)  # 404 if the loan belongs to another household
    db.delete(item)
    db.commit()
    return {"deleted": True}