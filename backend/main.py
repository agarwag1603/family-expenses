"""Merged FastAPI app for Family Expense Tracker (auth, expenses, incomes, investments, budgets, summary).

Run with:  uvicorn extensions:app
"""
import os
from calendar import monthrange
from datetime import date, datetime, timedelta, timezone
from typing import Optional

from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from jose import JWTError, jwt
from pwdlib import PasswordHash
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import Date, DateTime, ForeignKey, Numeric, String, create_engine, func
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, relationship, sessionmaker

DATABASE_URL = os.environ["DATABASE_URL"]
JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALGORITHM = "HS256"
TOKEN_MINUTES = 60 * 24 * 7

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
password_hash = PasswordHash.recommended()
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


# ---------- Tables ----------
class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    password: Mapped[str] = mapped_column(String(255))
    expenses: Mapped[list["Expense"]] = relationship(back_populates="payer")


class Expense(Base):  # unchanged, so existing data keeps working
    __tablename__ = "expenses"
    id: Mapped[int] = mapped_column(primary_key=True)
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
    amount: Mapped[float] = mapped_column(Numeric(12, 2))
    source: Mapped[str] = mapped_column(String(80))
    description: Mapped[str] = mapped_column(String(250), default="")
    income_date: Mapped[date] = mapped_column(Date, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))


class Investment(Base):
    __tablename__ = "investments"
    id: Mapped[int] = mapped_column(primary_key=True)
    amount: Mapped[float] = mapped_column(Numeric(12, 2))
    asset_type: Mapped[str] = mapped_column(String(80))
    description: Mapped[str] = mapped_column(String(250), default="")  # ticker or fund name
    invest_date: Mapped[date] = mapped_column(Date, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))


class Budget(Base):
    __tablename__ = "budgets"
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
    username: str


# ---------- Auth & DB ----------
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def create_token(user: User) -> str:
    expires = datetime.now(timezone.utc) + timedelta(minutes=TOKEN_MINUTES)
    return jwt.encode({"sub": str(user.id), "exp": expires}, JWT_SECRET, algorithm=JWT_ALGORITHM)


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
    if not user:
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


@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        for username, env_name in [("gaurav", "USER1_PASSWORD"), ("avneet", "USER2_PASSWORD")]:
            if not db.query(User).filter_by(username=username).first():
                raw_password = os.getenv(env_name)
                if not raw_password:
                    raise RuntimeError(f"Set {env_name} before starting the API")
                db.add(User(username=username, password=password_hash.hash(raw_password)))
        db.commit()


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/auth/login", response_model=Token)
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter_by(username=form.username).first()
    if not user or not password_hash.verify(form.password, user.password):
        raise HTTPException(status_code=401, detail="Incorrect username or password")
    return Token(access_token=create_token(user), username=user.username)


@app.get("/users")
def users(db: Session = Depends(get_db), _user: User = Depends(current_user)):
    return [{"id": u.id, "username": u.username} for u in db.query(User).order_by(User.id).all()]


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


def register(path: str, model, schema_in, schema_out, date_field: str, user_field: str):
    """List, add, update, and delete routes shared by expenses, incomes, and investments."""
    column = getattr(model, date_field)

    def check_user(db: Session, payload):
        if not db.get(User, getattr(payload, user_field)):
            raise HTTPException(400, "Unknown person")

    def find(db: Session, item_id: int):
        item = db.get(model, item_id)
        if not item:
            raise HTTPException(404, "Record not found")
        return item

    @app.get(path, response_model=list[schema_out])
    def list_items(
        month: Optional[str] = None,
        start: Optional[date] = None,
        end: Optional[date] = None,
        db: Session = Depends(get_db),
        _user: User = Depends(current_user),
    ):
        query = db.query(model)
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
        _user: User = Depends(current_user),
    ):
        check_user(db, payload)
        first = getattr(payload, date_field)
        items = [
            model(**{**payload.model_dump(), date_field: add_months(first, i)})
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
        _user: User = Depends(current_user),
    ):
        item = find(db, item_id)
        check_user(db, payload)
        for key, value in payload.model_dump().items():
            setattr(item, key, value)
        db.commit()
        db.refresh(item)
        return item

    @app.delete(path + "/{item_id}")
    def delete_item(item_id: int, db: Session = Depends(get_db), _user: User = Depends(current_user)):
        db.delete(find(db, item_id))
        db.commit()
        return {"deleted": True}


register("/expenses", Expense, ExpenseIn, ExpenseOut, "expense_date", "paid_by_user_id")
register("/incomes", Income, IncomeIn, IncomeOut, "income_date", "user_id")
register("/investments", Investment, InvestmentIn, InvestmentOut, "invest_date", "user_id")


# ---------- Budgets & summary ----------
@app.get("/budgets", response_model=list[BudgetItem])
def list_budgets(db: Session = Depends(get_db), _user: User = Depends(current_user)):
    return db.query(Budget).all()


@app.put("/budgets", response_model=list[BudgetItem])
def save_budgets(
    items: list[BudgetItem],
    db: Session = Depends(get_db),
    _user: User = Depends(current_user),
):
    for item in items:
        row = db.get(Budget, item.category)
        if item.monthly_limit == 0:  # zero means "no limit"
            if row:
                db.delete(row)
        elif row:
            row.monthly_limit = item.monthly_limit
        else:
            db.add(Budget(**item.model_dump()))
        db.flush()
    db.commit()
    return db.query(Budget).all()


@app.get("/summary")
def summary(month: str, db: Session = Depends(get_db), _user: User = Depends(current_user)):
    start, end = month_bounds(month)
    in_month = (Expense.expense_date >= start, Expense.expense_date < end)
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