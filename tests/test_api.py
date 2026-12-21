import os, tempfile, importlib, sys
os.environ["DIGIRAKSHA_DATA_DIR"] = tempfile.mkdtemp()
os.environ["DIGIRAKSHA_ADMIN_PASSWORD"] = "adminpass-test"
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
from fastapi.testclient import TestClient
import backend

c = TestClient(backend.app)


def signup(email, pw="password123"):
    assert c.post("/api/register", json={"username": email, "password": pw}).status_code == 200
    r = c.post("/api/login", json={"username": email, "password": pw})
    assert r.status_code == 200
    return {"Authorization": "Bearer " + r.json()["token"]}


def test_flow():
    a = signup("a@example.com")
    b = signup("b@example.com")
    # validation
    assert c.post("/api/register", json={"username": "x", "password": "password123"}).status_code == 400
    assert c.post("/api/register", json={"username": "a@example.com", "password": "password123"}).status_code == 400
    assert c.post("/api/register", json={"username": "c@example.com", "password": "short"}).status_code == 400
    # auth required
    assert c.get("/api/documents").status_code == 401
    assert c.get("/api/stats", headers={"Authorization": "Bearer nope"}).status_code == 401
    # document upload/list/download/isolation/delete
    r = c.post("/api/documents", headers=a, files={"file": ("aadhar.pdf", b"%PDF-secret", "application/pdf")}, data={"category": "ID"})
    assert r.status_code == 200
    docs = c.get("/api/documents", headers=a).json()
    assert len(docs) == 1 and docs[0]["name"] == "aadhar.pdf" and "stored_name" not in docs[0]
    did = docs[0]["id"]
    assert c.get(f"/api/documents/{did}/download", headers=a).content == b"%PDF-secret"
    assert c.get(f"/api/documents/{did}/download", headers=b).status_code == 404
    assert c.delete(f"/api/documents/{did}", headers=b).status_code == 404
    # stored file is encrypted
    stored = list(backend.UPLOAD_DIR.iterdir())[0].read_bytes()
    assert b"secret" not in stored
    # bad extension / empty
    assert c.post("/api/documents", headers=a, files={"file": ("x.exe", b"MZ", "application/octet-stream")}).status_code == 400
    assert c.post("/api/documents", headers=a, files={"file": ("x.pdf", b"", "application/pdf")}).status_code == 400
    # medical
    r = c.post("/api/medical", headers=a, files={"file": ("blood.pdf", b"x", "application/pdf")}, data={"hospital": "AIIMS", "doctor": "Dr S", "report_date": "2026-05-01"})
    assert r.status_code == 200 and c.get("/api/medical", headers=a).json()[0]["hospital"] == "AIIMS"
    # credentials encrypted at rest, masked in list
    c.post("/api/credentials", headers=a, json={"account_type": "Netflix", "account_username": "me", "account_password": "hunter2"})
    lst = c.get("/api/credentials", headers=a).json()
    assert "hunter2" not in str(lst)
    cid = lst[0]["id"]
    assert c.get(f"/api/credentials/{cid}/reveal", headers=a).json()["password"] == "hunter2"
    assert c.get(f"/api/credentials/{cid}/reveal", headers=b).status_code == 404
    raw = backend.get_db().execute("select password_enc from credentials").fetchone()[0]
    assert "hunter2" not in raw
    # notes + auto destruct
    c.post("/api/notes", headers=a, json={"title": "t", "content": "hello", "auto_destruct": "1H"})
    c.post("/api/notes", headers=a, json={"title": "t2", "content": "bye", "auto_destruct": "NEVER"})
    assert len(c.get("/api/notes", headers=a).json()) == 2
    db = backend.get_db(); db.execute("update notes set expires_at = 1 where title='t'"); db.commit()
    assert [n["title"] for n in c.get("/api/notes", headers=a).json()] == ["t2"]
    assert c.post("/api/notes", headers=a, json={"content": "x", "auto_destruct": "BAD"}).status_code == 400
    # stats / activity
    assert c.get("/api/stats", headers=a).json() == {"documents": 1, "credentials": 1, "medical_reports": 1, "notes": 1}
    assert c.get("/api/stats", headers=b).json()["documents"] == 0
    assert len(c.get("/api/activity", headers=a).json()) == 4
    # logout invalidates
    assert c.post("/api/logout", headers=b).status_code == 200
    assert c.get("/api/stats", headers=b).status_code == 401
    # delete account needs password
    assert c.post("/api/account/delete", headers=a, json={"password": "wrong"}).status_code == 403
    assert c.post("/api/account/delete", headers=a, json={"password": "password123"}).status_code == 200
    assert list(backend.UPLOAD_DIR.iterdir()) == []


def test_admin_and_lockout_and_static():
    assert c.get("/api/admin/stats").status_code == 401
    u = signup("z@example.com")
    assert c.get("/api/admin/users", headers=u).status_code == 401  # user token is not admin
    assert c.post("/api/admin/login", json={"username": "admin", "password": "admin123"}).status_code == 401
    t = c.post("/api/admin/login", json={"username": "admin", "password": "adminpass-test"}).json()["token"]
    h = {"Authorization": "Bearer " + t}
    assert any(x["username"] == "z@example.com" for x in c.get("/api/admin/users", headers=h).json())
    assert c.delete("/api/admin/users/z@example.com", headers=h).status_code == 200
    assert c.get("/api/admin/logs", headers=h).json()
    for _ in range(5):
        c.post("/api/login", json={"username": "ghost@example.com", "password": "x"})
    assert c.post("/api/login", json={"username": "ghost@example.com", "password": "x"}).status_code == 429
    # static: frontend served, backend source/db NOT served
    assert c.get("/").status_code == 200
    assert c.get("/backend.py").status_code == 404
    assert c.get("/data/digiraksha.db").status_code == 404
    assert c.get("/digiraksha.db").status_code == 404
