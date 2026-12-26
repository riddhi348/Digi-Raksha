# DigiRaksha

A self-hosted personal vault for **documents, medical reports, saved logins and secure notes**.
Everything sensitive is encrypted on the server before it is stored.

## Features
- Sign up / sign in (passwords hashed with PBKDF2, login rate-limited)
- **Forgot password without email/SMS**: a one-time *recovery code* is shown at signup that never changes (users can view it again on the profile page after entering their password). It is free and fully automatic; the admin cannot see it.
- **Profile** with photo (gallery or camera), stored on the server
- Mobile friendly: sidebar becomes a burger-menu drawer
- **Documents & medical reports**: real file upload, view, download, delete (files encrypted at rest)
- **Credentials**: saved passwords encrypted at rest, hidden by default, reveal/copy on demand, built-in password generator
- **Secure notes**: encrypted at rest
- Dashboard with live counts and recent activity
- Admin panel: user list, delete users, audit log
- Each user can only ever see their own data

## Run locally
Needs Python 3.9+.

```bash
./run-local.sh          # Linux / macOS
# Windows: double-click run-local.ps1 (or: py -m venv .venv ; .venv\Scripts\pip install -r requirements.txt ; .venv\Scripts\python backend.py)
```
Open http://127.0.0.1:8000

On first start the server generates:
- `data/secret.key`: the encryption key. **Back it up**: without it, stored files/notes/passwords cannot be decrypted.
- `data/admin_password.txt`: the admin password (username `admin`), sign in at `/admin-signin.html`.

## Docker
```bash
docker build -t digiraksha .
docker run -p 8000:8000 -v digiraksha-data:/data \
  -e DIGIRAKSHA_ADMIN_PASSWORD='choose-a-strong-one' digiraksha
```
For production put it behind HTTPS (Caddy / nginx / Render / Railway etc.) and keep `/data` on a persistent disk.
Serverless hosts such as Vercel are **not** suitable (no persistent disk for SQLite + uploads).

## Configuration (environment variables)
| Variable | Default | Meaning |
|---|---|---|
| `DIGIRAKSHA_DATA_DIR` | `./data` | DB, encrypted uploads, key |
| `DIGIRAKSHA_SECRET_KEY` | generated | Fernet key (`python -c "from cryptography.fernet import Fernet;print(Fernet.generate_key().decode())"`) |
| `DIGIRAKSHA_ADMIN_USERNAME` / `DIGIRAKSHA_ADMIN_PASSWORD` | `admin` / random | Admin login |
| `DIGIRAKSHA_SESSION_TTL` | 7 days | User session length (seconds) |
| `DIGIRAKSHA_MAX_UPLOAD_MB` | 20 | Upload limit |
| `DIGIRAKSHA_CORS_ORIGINS` | `*` | Comma-separated allowed origins |
| `DIGIRAKSHA_HOST` / `DIGIRAKSHA_PORT` | `127.0.0.1` / `8000` | Bind address |

## Project layout
```
backend.py        FastAPI app + API (/api/...) + serves frontend/
frontend/         static pages (HTML/CSS/JS); vault.js = vault UI, app.js = auth/admin/theme
tests/            API tests  ->  pip install -r requirements-dev.txt && pytest
```

## Known limitations / ideas
- Encryption is server-side: the server operator holds the key. True zero-knowledge (client-side encryption) would be a larger redesign.
- No password reset / email verification yet.
- Admin sessions and rate-limit counters are in memory (reset on restart).
