from __future__ import annotations

def send_security_email(to_email: str, subject: str, body: str) -> None:
    # SMTP can be wired later; for now, this is a deterministic server-side dispatch hook.
    print(f"[security-mail] to={to_email} subject={subject}\n{body}")
