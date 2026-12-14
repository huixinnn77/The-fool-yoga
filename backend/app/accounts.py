from datetime import date
from hashlib import pbkdf2_hmac, sha256
from secrets import compare_digest, token_hex
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from .database import get_db

router = APIRouter(prefix="/api")
DB = Annotated[Session, Depends(get_db)]

class Credentials(BaseModel):
    username: str = Field(pattern=r"^[a-zA-Z0-9_]{3,40}$")
    password: str = Field(min_length=8, max_length=128)

class Registration(Credentials):
    email: EmailStr | None = Field(default=None, max_length=254)

class Profile(BaseModel):
    email: EmailStr | None = Field(default=None, max_length=254)
    nickname: str = Field(min_length=1, max_length=40)
    voice: bool
    sound: bool
    minutes: Literal[10, 15, 20, 30]

class Note(BaseModel):
    mood: str = Field(default="", max_length=16)
    note: str = Field(default="", max_length=300)

class Entry(Note):
    is_test: bool = False
    entry_key: UUID
    practiced_on: date
    duration_minutes: int = Field(ge=1, le=180, strict=True)
class Login(BaseModel):
    username: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=128)

def encode(password, salt):
    return salt + "." + pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), 600000).hex()

def digest(token):
    return sha256(token.encode()).hexdigest()

def current(db: DB, yoga_session: str = Cookie(default="")):
    user = db.execute(text("""SELECT id,username,email,nickname,voice,sound,minutes FROM members
        JOIN logins ON members.id=logins.owner WHERE digest=:d AND expires>now()"""),
        {"d": digest(yoga_session)}).mappings().first()
    if not user:
        raise HTTPException(401, "請先登入")
    return dict(user)

User = Annotated[dict, Depends(current)]

def commit_account_change(db: Session, statement: str, values: dict):
    try:
        row = db.execute(text(statement), values).mappings().first()
        db.commit()
        return row
    except IntegrityError as exc:
        db.rollback()
        if getattr(getattr(exc.orig, "diag", None), "constraint_name", None) == "members_email_lower":
            raise HTTPException(409, "Email 已使用") from exc
        raise

@router.post("/register", status_code=201)
def register(data: Registration, db: DB):
    name = data.username.lower()
    row = commit_account_change(db, """
        INSERT INTO members(username, nickname, password_hash, email)
        VALUES(:name, :name, :password_hash, :email)
        ON CONFLICT(username) DO NOTHING
        RETURNING username
    """, {
        "name": name,
        "password_hash": encode(data.password, token_hex(16)),
        "email": data.email,
    })
    if row is None:
        raise HTTPException(409, "帳號已使用")
    return dict(row)

@router.post("/login")
def login(data: Login, db: DB, response: Response):
    row = db.execute(text("SELECT id,password_hash FROM members WHERE username = :n OR lower(email) = :n"),
                     {"n":data.username.strip().lower()}).first()
    salt = row.password_hash.split(".")[0] if row else token_hex(16)
    candidate = encode(data.password, salt)
    if not row or not compare_digest(row.password_hash, candidate):
        raise HTTPException(401, "帳號或密碼錯誤")
    token = token_hex(32)
    db.execute(text("DELETE FROM logins WHERE expires<=now()"))
    db.execute(text("INSERT INTO logins VALUES(:d,:id,now()+interval '7 days')"),
               {"d":digest(token),"id":row.id})
    db.commit()
    response.set_cookie("yoga_session", token, httponly=True, samesite="strict", max_age=604800)
    return current(db, token)

@router.post("/logout")
def logout(db: DB, response: Response, yoga_session: str = Cookie(default="")):
    db.execute(text("DELETE FROM logins WHERE digest=:d"), {"d":digest(yoga_session)})
    db.commit()
    response.delete_cookie("yoga_session")
    return {"ok":True}

@router.get("/me")
def me(user: User):
    return user

@router.put("/me")
def update(data: Profile, user: User, db: DB):
    row = commit_account_change(db, """
        UPDATE members
        SET nickname=:nickname, voice=:voice, sound=:sound, minutes=:minutes,
            email=CASE WHEN :update_email THEN :email ELSE email END
        WHERE id=:id
        RETURNING id, username, email, nickname, voice, sound, minutes
    """, {**data.model_dump(), "id": user["id"], "update_email": "email" in data.model_fields_set})
    if row is None:
        raise HTTPException(401, "請先登入")
    return dict(row)

@router.get("/practices")
def history(user: User, db: DB, testing: bool = False):
    return [dict(r) for r in db.execute(text("""SELECT id,duration_minutes,note,mood,
        practiced_on,created_at,is_test FROM practices WHERE owner=:id AND is_test=:testing ORDER BY id DESC"""),
        {"id":user["id"],"testing":testing}).mappings()]

@router.post("/practices", status_code=201)
def save(data: Entry, user: User, db: DB):
    result = db.execute(text("""INSERT INTO practices
        (owner,entry_key,practiced_on,duration_minutes,mood,note,is_test)
        VALUES(:owner,:entry_key,:practiced_on,:duration_minutes,:mood,:note,:is_test)
        ON CONFLICT(owner,entry_key) DO UPDATE SET entry_key=excluded.entry_key
        RETURNING id"""), {**data.model_dump(),"owner":user["id"]}).scalar_one()
    db.commit()
    return {"id":result}

@router.patch("/practices/{pid}")
def edit(pid: int, data: Note, user: User, db: DB):
    result = db.execute(text("""UPDATE practices SET mood=:mood,note=:note
        WHERE id=:pid AND owner=:owner"""), {**data.model_dump(),"pid":pid,"owner":user["id"]})
    if not result.rowcount:
        raise HTTPException(404, "找不到紀錄")
    db.commit()
    return {"id":pid}

@router.delete("/practices/{pid}", status_code=204)
def remove(pid: int, user: User, db: DB):
    if not db.execute(text("DELETE FROM practices WHERE id=:pid AND owner=:owner"),
                      {"pid":pid,"owner":user["id"]}).rowcount:
        raise HTTPException(404, "找不到紀錄")
    db.commit()
    return Response(status_code=204)

