import os
import tempfile
from pathlib import Path

_tmp = Path(tempfile.mkdtemp()) / "test.db"
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}"
os.environ["SMTP_HOST"] = ""
os.environ["ADMIN_PASSWORD"] = "test-secret"
os.environ["PUBLIC_BASE_URL"] = "http://testserver"
os.environ["AI_ASSISTANT"] = "off"
os.environ["SCHEDULER_ENABLED"] = "false"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.db import Base, engine  # noqa: E402
from app.email import sender  # noqa: E402
from app.limiter import limiter  # noqa: E402
from app.main import app  # noqa: E402

limiter.enabled = False


@pytest.fixture(autouse=True)
def no_retry_waits(monkeypatch):
    from app import ai_http

    monkeypatch.setattr(ai_http, "sleep", lambda seconds: None)


@pytest.fixture(autouse=True)
def clean_db():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    sender.outbox.clear()
    yield


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


ADMIN = {"X-Admin-Key": "test-secret"}
