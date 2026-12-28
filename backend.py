"""DigiRaksha backend.

FastAPI + SQLite. Serves the static frontend and a JSON API under /api.

Security model
- Passwords: PBKDF2-HMAC-SHA256 with per-user salt.
- Sessions: random bearer tokens; only a hash of the token is stored.
- Files, saved passwords and notes are encrypted at rest (Fernet / AES-128-CBC + HMAC).
- Every vault item belongs to a user id taken from the session, never from the request.

Configuration (environment variables)
  DIGIRAKSHA_DATA_DIR            where DB, uploads and key live (default ./data)
  DIGIRAKSHA_SECRET_KEY          Fernet key (default: generated into DATA_DIR/secret.key)
  DIGIRAKSHA_ADMIN_USERNAME      default "admin"
  DIGIRAKSHA_ADMIN_PASSWORD      admin password (default: random, written to DATA_DIR/admin_password.txt)
  DIGIRAKSHA_SESSION_TTL         user session seconds (default 7 days)
  DIGIRAKSHA_ADMIN_SESSION_TTL   admin session seconds (default 1 hour)
  DIGIRAKSHA_MAX_UPLOAD_MB       default 20
  DIGIRAKSHA_CORS_ORIGINS        comma separated, default "*"
  DIGIRAKSHA_HOST / DIGIRAKSHA_PORT
"""
import hashlib
import hmac
import mimetypes
import os
import re
import secrets
import sqlite3
import time
import uuid
from pathlib import Path
from typing import Optional
from urllib.parse import quote

from cryptography.fernet import Fernet, InvalidToken
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BASE_DIR / "frontend"
DATA_DIR = Path(os.getenv("DIGIRAKSHA_DATA_DIR", BASE_DIR / "data"))
UPLOAD_DIR = DATA_DIR / "uploads"
DB_PATH = DATA_DIR / "digiraksha.db"
for _d in (DATA_DIR, UPLOAD_DIR):
    _d.mkdir(parents=True, exist_ok=True)

SESSION_TTL = int(os.getenv("DIGIRAKSHA_SESSION_TTL", str(7 * 24 * 3600)))
ADMIN_SESSION_TTL = int(os.getenv("DIGIRAKSHA_ADMIN_SESSION_TTL", "3600"))
MAX_UPLOAD_BYTES = int(os.getenv("DIGIRAKSHA_MAX_UPLOAD_MB", "20")) * 1024 * 1024
ALLOWED_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png", ".webp", ".gif", ".txt", ".doc", ".docx"}
INLINE_SAFE_TYPES = {"application/pdf", "image/png", "image/jpeg", "image/gif", "image/webp"}

app = FastAPI(title="DigiRaksha", docs_url="/api/docs", redoc_url=None, openapi_url="/api/openapi.json")

_origins = [o.strip() for o in os.getenv("DIGIRAKSHA_CORS_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_credentials=False,  # we use Authorization headers, not cookies
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "same-origin")
    if request.url.path.startswith("/api/"):
        response.headers.setdefault("Cache-Control", "no-store")
    else:
        response.headers.setdefault("Cache-Control", "no-cache")  # revalidate (ETag) so new deploys show up at once
    return response


# --------------------------------------------------------------------------- crypto
def _load_fernet() -> Fernet:
    key = os.getenv("DIGIRAKSHA_SECRET_KEY")
    if key:
        return Fernet(key.encode())
    key_file = DATA_DIR / "secret.key"
    if not key_file.exists():
        key_file.write_bytes(Fernet.generate_key())
        try:
            key_file.chmod(0o600)
        except OSError:
            pass
    return Fernet(key_file.read_bytes().strip())


fernet = _load_fernet()


def enc_text(value: str) -> str:
    return fernet.encrypt(value.encode("utf-8")).decode("ascii")


def dec_text(token: str) -> str:
    try:
        return fernet.decrypt(token.encode("ascii")).decode("utf-8")
    except InvalidToken:
        raise HTTPException(status_code=500, detail="Could not decrypt data (wrong secret key?)")


def hash_password(password: str, iterations: int = 200_000) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), iterations).hex()
    return f"pbkdf2${iterations}${salt}${digest}"


def verify_password(password: str, stored: str) -> bool:
    try:
        _, iterations, salt, digest = stored.split("$")
        candidate = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), int(iterations)).hex()
        return hmac.compare_digest(candidate, digest)
    except (ValueError, TypeError):
        return False


RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O/1/I


def new_recovery_code() -> str:
    raw = "".join(secrets.choice(RECOVERY_ALPHABET) for _ in range(16))
    return "-".join(raw[i:i + 4] for i in range(0, 16, 4))


def normalize_recovery_code(code: str) -> str:
    return re.sub(r"[^A-Z0-9]", "", code.upper())


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


# --------------------------------------------------------------------------- admin config
ADMIN_USERNAME = os.getenv("DIGIRAKSHA_ADMIN_USERNAME", "admin")


def _load_admin_password_hash() -> str:
    env_pw = os.getenv("DIGIRAKSHA_ADMIN_PASSWORD")
    if env_pw:
        return hash_password(env_pw)
    pw_file = DATA_DIR / "admin_password.txt"
    if not pw_file.exists():
        pw_file.write_text(secrets.token_urlsafe(12))
        try:
            pw_file.chmod(0o600)
        except OSError:
            pass
        print(f"[DigiRaksha] Generated admin password -> {pw_file}  (username: {ADMIN_USERNAME})")
    return hash_password(pw_file.read_text().strip())


ADMIN_PASSWORD_HASH = _load_admin_password_hash()
admin_sessions: dict = {}
admin_audit_logs: list = []


def append_admin_audit(action: str, actor: str, target: Optional[str] = None, status: str = "success"):
    admin_audit_logs.insert(0, {
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),  # UTC; the browser shows it in IST
        "action": action,
        "actor": actor,
        "target": target or "-",
        "status": status,
    })
    del admin_audit_logs[200:]


# --------------------------------------------------------------------------- database
def get_db() -> sqlite3.Connection:
    db = sqlite3.connect(DB_PATH)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    return db


def init_db():
    db = get_db()
    db.executescript("""
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        recovery_hash TEXT,
        recovery_enc TEXT,
        full_name TEXT NOT NULL DEFAULT '',
        phone TEXT NOT NULL DEFAULT '',
        dob TEXT NOT NULL DEFAULT '',
        address TEXT NOT NULL DEFAULT '',
        avatar TEXT NOT NULL DEFAULT '',
        profile_updated_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS admin_profile (
        username TEXT PRIMARY KEY,
        full_name TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '',
        phone TEXT NOT NULL DEFAULT '',
        avatar TEXT NOT NULL DEFAULT '',
        updated_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS documents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        category TEXT NOT NULL DEFAULT 'Other',
        name TEXT NOT NULL,
        stored_name TEXT NOT NULL,
        mime TEXT NOT NULL,
        size INTEGER NOT NULL,
        created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS medical_reports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        hospital TEXT NOT NULL,
        doctor TEXT NOT NULL DEFAULT '',
        report_date TEXT NOT NULL DEFAULT '',
        stored_name TEXT NOT NULL,
        mime TEXT NOT NULL,
        size INTEGER NOT NULL,
        created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS credentials (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        account_type TEXT NOT NULL,
        account_username TEXT NOT NULL,
        password_enc TEXT NOT NULL,
        created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        content_enc TEXT NOT NULL,
        created_at INTEGER NOT NULL
    );
    """)
    # migrate databases created by older versions
    existing = {r["name"] for r in db.execute("PRAGMA table_info(users)").fetchall()}
    for col, ddl in [("recovery_hash", "TEXT"), ("recovery_enc", "TEXT"), ("full_name", "TEXT NOT NULL DEFAULT ''"),
                     ("phone", "TEXT NOT NULL DEFAULT ''"), ("dob", "TEXT NOT NULL DEFAULT ''"),
                     ("address", "TEXT NOT NULL DEFAULT ''"), ("avatar", "TEXT NOT NULL DEFAULT ''"),
                     ("profile_updated_at", "INTEGER")]:
        if col not in existing:
            db.execute(f"ALTER TABLE users ADD COLUMN {col} {ddl}")
    db.commit()
    db.close()


init_db()


def now() -> int:
    return int(time.time())


# --------------------------------------------------------------------------- auth helpers
def extract_bearer_token(authorization: Optional[str]) -> Optional[str]:
    if not authorization:
        return None
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        return None
    return token.strip()


class CurrentUser(dict):
    @property
    def id(self) -> int:
        return self["id"]


def require_user(authorization: Optional[str] = Header(default=None)) -> CurrentUser:
    token = extract_bearer_token(authorization)
    if not token:
        raise HTTPException(status_code=401, detail="Please sign in")
    db = get_db()
    try:
        db.execute("DELETE FROM sessions WHERE expires_at <= ?", (now(),))
        row = db.execute(
            "SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id "
            "WHERE s.token_hash = ? AND s.expires_at > ?",
            (token_hash(token), now()),
        ).fetchone()
        db.commit()
    finally:
        db.close()
    if not row:
        raise HTTPException(status_code=401, detail="Session expired, please sign in again")
    return CurrentUser(id=row["id"], username=row["username"])


def cleanup_expired_admin_sessions():
    t = time.time()
    for token in [k for k, v in admin_sessions.items() if v["expires_at"] <= t]:
        admin_sessions.pop(token, None)


def require_admin_session(authorization: Optional[str] = Header(default=None)):
    cleanup_expired_admin_sessions()
    token = extract_bearer_token(authorization)
    session = admin_sessions.get(token or "")
    if not session:
        raise HTTPException(status_code=401, detail="Admin authentication required")
    return session


# Simple in-memory brute-force protection: 5 failures -> 5 minute lockout
_failures: dict = {}
MAX_FAILURES, LOCKOUT_SECONDS = 5, 300


def _fail_key(request: Request, username: str) -> str:
    ip = request.client.host if request.client else "?"
    return f"{ip}|{username.lower()}"


def check_lockout(key: str):
    entry = _failures.get(key)
    if entry and entry["count"] >= MAX_FAILURES:
        if time.time() < entry["until"]:
            raise HTTPException(status_code=429, detail="Too many failed attempts. Try again in a few minutes.")
        _failures.pop(key, None)


def record_failure(key: str):
    entry = _failures.setdefault(key, {"count": 0, "until": 0})
    entry["count"] += 1
    entry["until"] = time.time() + LOCKOUT_SECONDS


# --------------------------------------------------------------------------- models
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class Credentials(BaseModel):
    username: str = Field(min_length=1, max_length=254)
    password: str = Field(min_length=1, max_length=256)


class CredentialCreate(BaseModel):
    account_type: str = Field(min_length=1, max_length=120)
    account_username: str = Field(min_length=1, max_length=254)
    account_password: str = Field(min_length=1, max_length=512)


class NoteCreate(BaseModel):
    title: str = Field(default="Untitled note", max_length=200)
    content: str = Field(min_length=1, max_length=20000)


class PasswordReset(BaseModel):
    username: str = Field(min_length=1, max_length=254)
    recovery_code: str = Field(min_length=1, max_length=64)
    new_password: str = Field(min_length=1, max_length=256)


class ProfileUpdate(BaseModel):
    full_name: str = Field(default="", max_length=100)
    phone: str = Field(default="", max_length=30)
    dob: str = Field(default="", max_length=10)
    address: str = Field(default="", max_length=300)


class AdminProfileUpdate(BaseModel):
    full_name: str = Field(default="", max_length=100)
    email: str = Field(default="", max_length=254)
    phone: str = Field(default="", max_length=30)


class AvatarUpdate(BaseModel):
    data_url: str = Field(min_length=1, max_length=400_000)


class AccountDelete(BaseModel):
    password: str


# --------------------------------------------------------------------------- auth endpoints
def _issue_session(db: sqlite3.Connection, user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    db.execute(
        "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
        (token_hash(token), user_id, now() + SESSION_TTL),
    )
    return token


@app.post("/api/register")
def register(body: Credentials):
    username = body.username.strip().lower()
    if username == ADMIN_USERNAME.lower():
        raise HTTPException(status_code=400, detail="This username is reserved")
    if not EMAIL_RE.match(username):
        raise HTTPException(status_code=400, detail="Enter a valid email address")
    if len(body.password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
    recovery_code = new_recovery_code()
    db = get_db()
    try:
        db.execute(
            "INSERT INTO users (username, password_hash, created_at, recovery_enc) VALUES (?, ?, ?, ?)",
            (username, hash_password(body.password), now(), enc_text(recovery_code)),
        )
        db.commit()
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=400, detail="An account with this email already exists")
    finally:
        db.close()
    return {"message": "Registration successful", "recovery_code": recovery_code}


@app.post("/api/login")
def login(body: Credentials, request: Request):
    username = body.username.strip().lower()
    key = _fail_key(request, username)
    check_lockout(key)
    db = get_db()
    try:
        row = db.execute("SELECT id, password_hash FROM users WHERE username = ?", (username,)).fetchone()
        if not row or not verify_password(body.password, row["password_hash"]):
            record_failure(key)
            raise HTTPException(status_code=401, detail="Invalid email or password")
        _failures.pop(key, None)
        token = _issue_session(db, row["id"])
        db.commit()
    finally:
        db.close()
    return {"message": "Login successful", "role": "user", "username": username, "token": token}


@app.post("/api/forgot-password")
def forgot_password(body: PasswordReset, request: Request):
    """Reset a password using the user's permanent recovery code. No email/SMS needed."""
    username = body.username.strip().lower()
    key = _fail_key(request, "reset:" + username)
    check_lockout(key)
    if len(body.new_password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
    db = get_db()
    try:
        row = db.execute("SELECT id, recovery_enc FROM users WHERE username = ?", (username,)).fetchone()
        ok = False
        if row and row["recovery_enc"]:
            stored = normalize_recovery_code(dec_text(row["recovery_enc"]))
            ok = hmac.compare_digest(stored, normalize_recovery_code(body.recovery_code))
        if not ok:
            record_failure(key)
            raise HTTPException(status_code=400, detail="Email or recovery code is incorrect")
        _failures.pop(key, None)
        db.execute("UPDATE users SET password_hash = ? WHERE id = ?", (hash_password(body.new_password), row["id"]))
        db.execute("DELETE FROM sessions WHERE user_id = ?", (row["id"],))
        db.commit()
    finally:
        db.close()
    return {"message": "Password changed"}


@app.post("/api/account/recovery-code")
def show_recovery_code(body: AccountDelete, user: CurrentUser = Depends(require_user)):
    """Show the user's one permanent recovery code (needs the password). Creates it once for older accounts."""
    db = get_db()
    try:
        row = db.execute("SELECT password_hash, recovery_enc FROM users WHERE id = ?", (user.id,)).fetchone()
        if not row or not verify_password(body.password, row["password_hash"]):
            raise HTTPException(status_code=403, detail="Incorrect password")
        if row["recovery_enc"]:
            code = dec_text(row["recovery_enc"])
        else:
            code = new_recovery_code()
            db.execute("UPDATE users SET recovery_enc = ? WHERE id = ?", (enc_text(code), user.id))
            db.commit()
    finally:
        db.close()
    return {"recovery_code": code}


@app.post("/api/logout")
def logout(authorization: Optional[str] = Header(default=None)):
    token = extract_bearer_token(authorization)
    if token:
        db = get_db()
        db.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash(token),))
        db.commit()
        db.close()
    return {"message": "Signed out"}


@app.get("/api/me")
def me(user: CurrentUser = Depends(require_user)):
    return {"username": user["username"]}


@app.post("/api/account/delete")
def delete_account(body: AccountDelete, user: CurrentUser = Depends(require_user)):
    db = get_db()
    try:
        row = db.execute("SELECT password_hash FROM users WHERE id = ?", (user.id,)).fetchone()
        if not row or not verify_password(body.password, row["password_hash"]):
            raise HTTPException(status_code=403, detail="Incorrect password")
        _purge_user(db, user.id)
        db.commit()
    finally:
        db.close()
    return {"message": "Account deleted successfully"}


def _purge_user(db: sqlite3.Connection, user_id: int):
    for table in ("documents", "medical_reports"):
        for r in db.execute(f"SELECT stored_name FROM {table} WHERE user_id = ?", (user_id,)).fetchall():
            _remove_file(r["stored_name"])
    db.execute("DELETE FROM users WHERE id = ?", (user_id,))  # cascades to everything else


# --------------------------------------------------------------------------- profile
AVATAR_PREFIXES = ("data:image/jpeg;base64,", "data:image/png;base64,", "data:image/webp;base64,")


def _profile_dict(row: sqlite3.Row) -> dict:
    return {
        "username": row["username"], "full_name": row["full_name"], "phone": row["phone"],
        "dob": row["dob"], "address": row["address"], "avatar": row["avatar"],
        "updated_at": row["profile_updated_at"],
    }


@app.get("/api/profile")
def get_profile(user: CurrentUser = Depends(require_user)):
    db = get_db()
    row = db.execute("SELECT * FROM users WHERE id = ?", (user.id,)).fetchone()
    db.close()
    return _profile_dict(row)


@app.put("/api/profile")
def update_profile(body: ProfileUpdate, user: CurrentUser = Depends(require_user)):
    db = get_db()
    db.execute(
        "UPDATE users SET full_name=?, phone=?, dob=?, address=?, profile_updated_at=? WHERE id=?",
        (body.full_name.strip(), body.phone.strip(), body.dob.strip(), body.address.strip(), now(), user.id),
    )
    db.commit()
    row = db.execute("SELECT * FROM users WHERE id = ?", (user.id,)).fetchone()
    db.close()
    return _profile_dict(row)


@app.put("/api/profile/avatar")
def update_avatar(body: AvatarUpdate, user: CurrentUser = Depends(require_user)):
    if not body.data_url.startswith(AVATAR_PREFIXES):
        raise HTTPException(status_code=400, detail="Please choose a JPG, PNG or WEBP image")
    db = get_db()
    db.execute("UPDATE users SET avatar = ?, profile_updated_at = ? WHERE id = ?", (body.data_url, now(), user.id))
    db.commit()
    db.close()
    return {"avatar": body.data_url}


@app.delete("/api/profile/avatar")
def remove_avatar(user: CurrentUser = Depends(require_user)):
    db = get_db()
    db.execute("UPDATE users SET avatar = '' WHERE id = ?", (user.id,))
    db.commit()
    db.close()
    return {"avatar": ""}


# --------------------------------------------------------------------------- file helpers
def _remove_file(stored_name: str):
    try:
        (UPLOAD_DIR / stored_name).unlink(missing_ok=True)
    except OSError:
        pass


async def _save_upload(file: UploadFile) -> dict:
    original = Path(file.filename or "file").name
    ext = Path(original).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"File type {ext or '(none)'} is not allowed")
    data = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail=f"File is larger than {MAX_UPLOAD_BYTES // (1024 * 1024)} MB")
    if not data:
        raise HTTPException(status_code=400, detail="The file is empty")
    stored_name = uuid.uuid4().hex + ".enc"
    (UPLOAD_DIR / stored_name).write_bytes(fernet.encrypt(data))
    mime = mimetypes.guess_type(original)[0] or "application/octet-stream"
    return {"name": original, "stored_name": stored_name, "mime": mime, "size": len(data)}


def _file_response(row: sqlite3.Row, inline: bool) -> Response:
    path = UPLOAD_DIR / row["stored_name"]
    if not path.exists():
        raise HTTPException(status_code=404, detail="File is missing on the server")
    try:
        data = fernet.decrypt(path.read_bytes())
    except InvalidToken:
        raise HTTPException(status_code=500, detail="Could not decrypt file (wrong secret key?)")
    safe_inline = inline and row["mime"] in INLINE_SAFE_TYPES
    disposition = "inline" if safe_inline else "attachment"
    headers = {"Content-Disposition": f"{disposition}; filename*=UTF-8''{quote(row['name'])}"}
    media_type = row["mime"] if safe_inline else "application/octet-stream"
    return Response(content=data, media_type=media_type, headers=headers)


def _doc_dict(r: sqlite3.Row) -> dict:
    return {k: r[k] for k in r.keys() if k not in ("user_id", "stored_name")}


# --------------------------------------------------------------------------- documents
@app.get("/api/documents")
def list_documents(user: CurrentUser = Depends(require_user)):
    db = get_db()
    rows = db.execute("SELECT * FROM documents WHERE user_id = ? ORDER BY id DESC", (user.id,)).fetchall()
    db.close()
    return [_doc_dict(r) for r in rows]


@app.post("/api/documents")
async def add_document(
    file: UploadFile = File(...),
    category: str = Form("Other"),
    user: CurrentUser = Depends(require_user),
):
    saved = await _save_upload(file)
    db = get_db()
    db.execute(
        "INSERT INTO documents (user_id, category, name, stored_name, mime, size, created_at) VALUES (?,?,?,?,?,?,?)",
        (user.id, category.strip()[:60] or "Other", saved["name"], saved["stored_name"], saved["mime"], saved["size"], now()),
    )
    db.commit()
    db.close()
    return {"message": "Document uploaded"}


@app.get("/api/documents/{item_id}/download")
def download_document(item_id: int, inline: bool = False, user: CurrentUser = Depends(require_user)):
    db = get_db()
    row = db.execute("SELECT * FROM documents WHERE id = ? AND user_id = ?", (item_id, user.id)).fetchone()
    db.close()
    if not row:
        raise HTTPException(status_code=404, detail="Document not found")
    return _file_response(row, inline)


@app.delete("/api/documents/{item_id}")
def delete_document(item_id: int, user: CurrentUser = Depends(require_user)):
    return _delete_file_item("documents", item_id, user)


def _delete_file_item(table: str, item_id: int, user: CurrentUser):
    db = get_db()
    row = db.execute(f"SELECT stored_name FROM {table} WHERE id = ? AND user_id = ?", (item_id, user.id)).fetchone()
    if not row:
        db.close()
        raise HTTPException(status_code=404, detail="Item not found")
    db.execute(f"DELETE FROM {table} WHERE id = ?", (item_id,))
    db.commit()
    db.close()
    _remove_file(row["stored_name"])
    return {"message": "Deleted"}


# --------------------------------------------------------------------------- medical reports
@app.get("/api/medical")
def list_medical(user: CurrentUser = Depends(require_user)):
    db = get_db()
    rows = db.execute("SELECT * FROM medical_reports WHERE user_id = ? ORDER BY id DESC", (user.id,)).fetchall()
    db.close()
    return [_doc_dict(r) for r in rows]


@app.post("/api/medical")
async def add_medical(
    file: UploadFile = File(...),
    hospital: str = Form(...),
    doctor: str = Form(""),
    report_date: str = Form(""),
    user: CurrentUser = Depends(require_user),
):
    if not hospital.strip():
        raise HTTPException(status_code=400, detail="Hospital / clinic name is required")
    saved = await _save_upload(file)
    db = get_db()
    db.execute(
        "INSERT INTO medical_reports (user_id, name, hospital, doctor, report_date, stored_name, mime, size, created_at) "
        "VALUES (?,?,?,?,?,?,?,?,?)",
        (user.id, saved["name"], hospital.strip()[:150], doctor.strip()[:150], report_date.strip()[:20],
         saved["stored_name"], saved["mime"], saved["size"], now()),
    )
    db.commit()
    db.close()
    return {"message": "Medical report uploaded"}


@app.get("/api/medical/{item_id}/download")
def download_medical(item_id: int, inline: bool = False, user: CurrentUser = Depends(require_user)):
    db = get_db()
    row = db.execute("SELECT * FROM medical_reports WHERE id = ? AND user_id = ?", (item_id, user.id)).fetchone()
    db.close()
    if not row:
        raise HTTPException(status_code=404, detail="Report not found")
    return _file_response(row, inline)


@app.delete("/api/medical/{item_id}")
def delete_medical(item_id: int, user: CurrentUser = Depends(require_user)):
    return _delete_file_item("medical_reports", item_id, user)


# --------------------------------------------------------------------------- credentials
@app.get("/api/credentials")
def list_credentials(user: CurrentUser = Depends(require_user)):
    db = get_db()
    rows = db.execute(
        "SELECT id, account_type, account_username, created_at FROM credentials WHERE user_id = ? ORDER BY id DESC",
        (user.id,),
    ).fetchall()
    db.close()
    return [dict(r) for r in rows]


@app.post("/api/credentials")
def add_credential(body: CredentialCreate, user: CurrentUser = Depends(require_user)):
    db = get_db()
    db.execute(
        "INSERT INTO credentials (user_id, account_type, account_username, password_enc, created_at) VALUES (?,?,?,?,?)",
        (user.id, body.account_type.strip(), body.account_username.strip(), enc_text(body.account_password), now()),
    )
    db.commit()
    db.close()
    return {"message": "Credential saved"}


@app.get("/api/credentials/{item_id}/reveal")
def reveal_credential(item_id: int, user: CurrentUser = Depends(require_user)):
    db = get_db()
    row = db.execute("SELECT password_enc FROM credentials WHERE id = ? AND user_id = ?", (item_id, user.id)).fetchone()
    db.close()
    if not row:
        raise HTTPException(status_code=404, detail="Credential not found")
    return {"password": dec_text(row["password_enc"])}


@app.delete("/api/credentials/{item_id}")
def delete_credential(item_id: int, user: CurrentUser = Depends(require_user)):
    db = get_db()
    cur = db.execute("DELETE FROM credentials WHERE id = ? AND user_id = ?", (item_id, user.id))
    db.commit()
    db.close()
    if cur.rowcount == 0:
        raise HTTPException(status_code=404, detail="Credential not found")
    return {"message": "Deleted"}


# --------------------------------------------------------------------------- notes
@app.get("/api/notes")
def list_notes(user: CurrentUser = Depends(require_user)):
    db = get_db()
    rows = db.execute("SELECT * FROM notes WHERE user_id = ? ORDER BY id DESC", (user.id,)).fetchall()
    db.close()
    return [
        {"id": r["id"], "title": r["title"], "content": dec_text(r["content_enc"]), "created_at": r["created_at"]}
        for r in rows
    ]


@app.post("/api/notes")
def add_note(body: NoteCreate, user: CurrentUser = Depends(require_user)):
    db = get_db()
    db.execute(
        "INSERT INTO notes (user_id, title, content_enc, created_at) VALUES (?,?,?,?)",
        (user.id, body.title.strip() or "Untitled note", enc_text(body.content), now()),
    )
    db.commit()
    db.close()
    return {"message": "Note saved"}


@app.delete("/api/notes/{item_id}")
def delete_note(item_id: int, user: CurrentUser = Depends(require_user)):
    db = get_db()
    cur = db.execute("DELETE FROM notes WHERE id = ? AND user_id = ?", (item_id, user.id))
    db.commit()
    db.close()
    if cur.rowcount == 0:
        raise HTTPException(status_code=404, detail="Note not found")
    return {"message": "Deleted"}


# --------------------------------------------------------------------------- dashboard
@app.get("/api/stats")
def get_stats(user: CurrentUser = Depends(require_user)):
    db = get_db()
    count = lambda t: db.execute(f"SELECT COUNT(*) FROM {t} WHERE user_id = ?", (user.id,)).fetchone()[0]
    out = {
        "documents": count("documents"),
        "credentials": count("credentials"),
        "medical_reports": count("medical_reports"),
        "notes": count("notes"),
    }
    db.close()
    return out


@app.get("/api/activity")
def recent_activity(user: CurrentUser = Depends(require_user)):
    db = get_db()
    rows = db.execute(
        """
        SELECT * FROM (
          SELECT 'document' AS kind, name AS title, created_at FROM documents WHERE user_id = :u
          UNION ALL SELECT 'medical', name, created_at FROM medical_reports WHERE user_id = :u
          UNION ALL SELECT 'credential', account_type, created_at FROM credentials WHERE user_id = :u
          UNION ALL SELECT 'note', title, created_at FROM notes WHERE user_id = :u
        ) ORDER BY created_at DESC LIMIT 8
        """,
        {"u": user.id},
    ).fetchall()
    db.close()
    return [dict(r) for r in rows]


# --------------------------------------------------------------------------- admin
@app.post("/api/admin/login")
def admin_login(body: Credentials, request: Request):
    username = body.username.strip()
    key = _fail_key(request, "admin:" + username)
    check_lockout(key)
    if username != ADMIN_USERNAME or not verify_password(body.password, ADMIN_PASSWORD_HASH):
        record_failure(key)
        append_admin_audit("admin_login", username or "unknown", status="failed")
        raise HTTPException(status_code=401, detail="Invalid admin credentials")
    _failures.pop(key, None)
    cleanup_expired_admin_sessions()
    token = secrets.token_urlsafe(32)
    admin_sessions[token] = {"username": username, "expires_at": time.time() + ADMIN_SESSION_TTL}
    append_admin_audit("admin_login", username)
    return {"message": "Admin login successful", "role": "admin", "username": username, "token": token}


@app.get("/api/admin/session")
def get_admin_session(session=Depends(require_admin_session)):
    return {
        "authenticated": True,
        "username": session["username"],
        "expires_in": max(0, int(session["expires_at"] - time.time())),
    }


@app.post("/api/admin/logout")
def admin_logout(authorization: Optional[str] = Header(default=None)):
    token = extract_bearer_token(authorization)
    session = admin_sessions.pop(token or "", None)
    if session:
        append_admin_audit("admin_logout", session["username"])
    return {"message": "Admin session ended"}


@app.get("/api/admin/stats")
def get_admin_stats(session=Depends(require_admin_session)):
    db = get_db()
    count = lambda t: db.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
    docs, meds = count("documents"), count("medical_reports")
    out = {
        "total_users": count("users"),
        "total_documents": docs,
        "total_credentials": count("credentials"),
        "total_medical": meds,
        "total_notes": count("notes"),
        "storage_utilization": min(100, (docs + meds) * 2),
    }
    db.close()
    return out


@app.get("/api/admin/users")
def get_admin_users(session=Depends(require_admin_session)):
    db = get_db()
    rows = db.execute("SELECT id, username, created_at FROM users ORDER BY id DESC").fetchall()
    db.close()
    return [
        {"id": r["id"], "username": r["username"],
         "created_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(r["created_at"]))}
        for r in rows
    ]


@app.delete("/api/admin/users/{username}")
def admin_delete_user(username: str, session=Depends(require_admin_session)):
    db = get_db()
    row = db.execute("SELECT id FROM users WHERE username = ?", (username,)).fetchone()
    if not row:
        db.close()
        append_admin_audit("delete_user", session["username"], username, status="failed")
        raise HTTPException(status_code=404, detail="User not found")
    _purge_user(db, row["id"])
    db.commit()
    db.close()
    append_admin_audit("delete_user", session["username"], username)
    return {"message": "User deleted successfully"}


def _admin_profile_dict(username: str, session: dict) -> dict:
    db = get_db()
    row = db.execute("SELECT * FROM admin_profile WHERE username = ?", (username,)).fetchone()
    db.close()
    return {
        "username": username,
        "full_name": row["full_name"] if row else "",
        "email": row["email"] if row else "",
        "phone": row["phone"] if row else "",
        "avatar": row["avatar"] if row else "",
        "updated_at": row["updated_at"] if row else None,
        "session_expires_in": max(0, int(session["expires_at"] - time.time())),
    }


@app.get("/api/admin/profile")
def get_admin_profile(session=Depends(require_admin_session)):
    return _admin_profile_dict(session["username"], session)


@app.put("/api/admin/profile")
def update_admin_profile(body: AdminProfileUpdate, session=Depends(require_admin_session)):
    email = body.email.strip()
    if email and not EMAIL_RE.match(email):
        raise HTTPException(status_code=400, detail="Enter a valid email address")
    db = get_db()
    db.execute(
        "INSERT INTO admin_profile (username, full_name, email, phone, updated_at) VALUES (?,?,?,?,?) "
        "ON CONFLICT(username) DO UPDATE SET full_name=excluded.full_name, email=excluded.email, "
        "phone=excluded.phone, updated_at=excluded.updated_at",
        (session["username"], body.full_name.strip(), email, body.phone.strip(), now()),
    )
    db.commit()
    db.close()
    append_admin_audit("update_profile", session["username"])
    return _admin_profile_dict(session["username"], session)


@app.put("/api/admin/profile/avatar")
def update_admin_avatar(body: AvatarUpdate, session=Depends(require_admin_session)):
    if not body.data_url.startswith(AVATAR_PREFIXES):
        raise HTTPException(status_code=400, detail="Please choose a JPG, PNG or WEBP image")
    db = get_db()
    db.execute(
        "INSERT INTO admin_profile (username, avatar, updated_at) VALUES (?,?,?) "
        "ON CONFLICT(username) DO UPDATE SET avatar=excluded.avatar, updated_at=excluded.updated_at",
        (session["username"], body.data_url, now()),
    )
    db.commit()
    db.close()
    return {"avatar": body.data_url}


@app.delete("/api/admin/profile/avatar")
def remove_admin_avatar(session=Depends(require_admin_session)):
    db = get_db()
    db.execute("UPDATE admin_profile SET avatar = '' WHERE username = ?", (session["username"],))
    db.commit()
    db.close()
    return {"avatar": ""}


@app.get("/api/admin/logs")
def get_admin_logs(session=Depends(require_admin_session)):
    return admin_audit_logs


# --------------------------------------------------------------------------- frontend
@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/")
def read_root():
    return FileResponse(FRONTEND_DIR / "homepage.html")


app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="static")


if __name__ == "__main__":
    import uvicorn

    # Render/Railway/Heroku style hosts provide PORT and need 0.0.0.0
    port = int(os.getenv("DIGIRAKSHA_PORT") or os.getenv("PORT") or "8000")
    host = os.getenv("DIGIRAKSHA_HOST") or ("0.0.0.0" if os.getenv("PORT") else "127.0.0.1")
    uvicorn.run("backend:app", host=host, port=port)
