import os, tempfile, importlib, sys
os.environ["DIGIRAKSHA_DATA_DIR"] = tempfile.mkdtemp()
os.environ["DIGIRAKSHA_ADMIN_PASSWORD"] = "adminpass-test"
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
from fastapi.testclient import TestClient
import backend

c = TestClient(backend.app)
CODES = {}


def signup(email, pw="password123"):
    r = c.post("/api/register", json={"username": email, "password": pw})
    assert r.status_code == 200 and len(r.json()["recovery_code"]) == 19
    CODES[email] = r.json()["recovery_code"]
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
    # notes
    c.post("/api/notes", headers=a, json={"title": "t", "content": "hello"})
    c.post("/api/notes", headers=a, json={"title": "t2", "content": "bye"})
    assert [n["title"] for n in c.get("/api/notes", headers=a).json()] == ["t2", "t"]
    nid = c.get("/api/notes", headers=a).json()[0]["id"]
    assert c.delete(f"/api/notes/{nid}", headers=b).status_code == 404
    assert c.delete(f"/api/notes/{nid}", headers=a).status_code == 200
    c.post("/api/notes", headers=a, json={"title": "t3", "content": "again"})
    # stats / activity
    assert c.get("/api/stats", headers=a).json() == {"documents": 1, "credentials": 1, "medical_reports": 1, "notes": 2}
    assert c.get("/api/stats", headers=b).json()["documents"] == 0
    assert len(c.get("/api/activity", headers=a).json()) == 5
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


def test_forgot_password_with_permanent_recovery_code():
    h = signup("f@example.com")
    code = CODES["f@example.com"]
    new = {"username": "f@example.com", "recovery_code": code, "new_password": "brand-new-pass"}
    assert c.post("/api/forgot-password", json={**new, "recovery_code": "AAAA-BBBB-CCCC-DDDD"}).status_code == 400
    assert c.post("/api/forgot-password", json={**new, "username": "nobody@example.com"}).status_code == 400
    assert c.post("/api/forgot-password", json={**new, "new_password": "short"}).status_code == 400
    # works (case/dash insensitive) and kills old sessions
    r = c.post("/api/forgot-password", json={**new, "recovery_code": code.lower().replace("-", " ")})
    assert r.status_code == 200 and "recovery_code" not in r.json()
    assert c.get("/api/stats", headers=h).status_code == 401
    assert c.post("/api/login", json={"username": "f@example.com", "password": "password123"}).status_code == 401
    # the code does NOT change: it still works the next time
    assert c.post("/api/forgot-password", json={**new, "new_password": "another-pass-1"}).status_code == 200
    h2 = {"Authorization": "Bearer " + c.post("/api/login", json={"username": "f@example.com", "password": "another-pass-1"}).json()["token"]}
    assert c.post("/api/account/recovery-code", headers=h2, json={"password": "wrong"}).status_code == 403
    assert c.post("/api/account/recovery-code", headers=h2, json={"password": "another-pass-1"}).json()["recovery_code"] == code


def test_legacy_account_gets_one_code_then_it_is_stable():
    h = signup("legacy@example.com")
    db = backend.get_db(); db.execute("update users set recovery_enc = NULL where username='legacy@example.com'"); db.commit()
    first = c.post("/api/account/recovery-code", headers=h, json={"password": "password123"}).json()["recovery_code"]
    assert c.post("/api/account/recovery-code", headers=h, json={"password": "password123"}).json()["recovery_code"] == first


def test_profile_and_avatar():
    h = signup("p@example.com")
    assert c.get("/api/profile", headers=h).json()["full_name"] == ""
    r = c.put("/api/profile", headers=h, json={"full_name": "Riddhi", "phone": "999", "dob": "2000-01-01", "address": "Kanpur"})
    assert r.status_code == 200 and r.json()["full_name"] == "Riddhi" and r.json()["updated_at"]
    img = "data:image/jpeg;base64,/9j/4AAQ"
    assert c.put("/api/profile/avatar", headers=h, json={"data_url": img}).status_code == 200
    assert c.get("/api/profile", headers=h).json()["avatar"] == img
    assert c.put("/api/profile/avatar", headers=h, json={"data_url": "data:text/html;base64,PHNjcmlwdD4="}).status_code == 400
    assert c.put("/api/profile/avatar", headers=h, json={"data_url": "javascript:alert(1)"}).status_code == 400
    assert c.delete("/api/profile/avatar", headers=h).json()["avatar"] == ""
    assert c.get("/api/profile").status_code == 401


def test_admin_cannot_see_recovery_codes_or_user_data():
    signup("r@example.com")
    t_ = c.post("/api/admin/login", json={"username": "admin", "password": "adminpass-test"}).json()["token"]
    h = {"Authorization": "Bearer " + t_}
    assert c.get("/api/admin/users/r@example.com/recovery-code", headers=h).status_code in (404, 405)
    users = c.get("/api/admin/users", headers=h).json()
    assert set(users[0].keys()) == {"id", "username", "created_at"}
    for path in ("/api/documents", "/api/notes", "/api/credentials", "/api/medical", "/api/profile"):
        assert c.get(path, headers=h).status_code == 401  # admin token cannot read user data


def test_admin_profile():
    assert c.get("/api/admin/profile").status_code == 401
    u = signup("notadmin@example.com")
    assert c.get("/api/admin/profile", headers=u).status_code == 401  # normal users cannot use admin profile
    t_ = c.post("/api/admin/login", json={"username": "admin", "password": "adminpass-test"}).json()["token"]
    h = {"Authorization": "Bearer " + t_}
    p = c.get("/api/admin/profile", headers=h).json()
    assert p["username"] == "admin" and p["full_name"] == "" and p["session_expires_in"] > 0
    assert c.put("/api/admin/profile", headers=h, json={"full_name": "Riddhi", "email": "bad", "phone": ""}).status_code == 400
    r = c.put("/api/admin/profile", headers=h, json={"full_name": "Riddhi", "email": "riddhi@example.com", "phone": "999"})
    assert r.status_code == 200 and r.json()["full_name"] == "Riddhi" and r.json()["updated_at"]
    img = "data:image/png;base64,iVBORw0KGgo="
    assert c.put("/api/admin/profile/avatar", headers=h, json={"data_url": img}).status_code == 200
    assert c.put("/api/admin/profile/avatar", headers=h, json={"data_url": "data:text/html;base64,AA=="}).status_code == 400
    got = c.get("/api/admin/profile", headers=h).json()
    assert got["avatar"] == img and got["full_name"] == "Riddhi"  # avatar upload keeps the other details
    assert c.delete("/api/admin/profile/avatar", headers=h).json()["avatar"] == ""
    # normal user profile endpoint is unaffected by admin token
    assert c.get("/api/profile", headers=h).status_code == 401
