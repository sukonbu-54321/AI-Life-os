"""CloudFront 経由のみ受け付ける共有ヘッダー検証（Lambda 上のみ有効）"""
import pytest
from fastapi.testclient import TestClient

import main
from main import app

SECRET = "test-origin-secret"


@pytest.fixture(name="lambda_mode")
def lambda_mode_fixture(monkeypatch):
    monkeypatch.setattr(main, "ON_LAMBDA", True)
    monkeypatch.setattr(main, "ORIGIN_VERIFY_SECRET", SECRET)
    return TestClient(app)


def test_rejects_request_without_header(lambda_mode):
    assert lambda_mode.get("/healthz").status_code == 403


def test_rejects_wrong_header(lambda_mode):
    assert lambda_mode.get("/healthz", headers={"x-origin-verify": "wrong"}).status_code == 403


def test_accepts_correct_header(lambda_mode):
    assert lambda_mode.get("/healthz", headers={"x-origin-verify": SECRET}).status_code == 200


def test_fail_closed_when_secret_unset(monkeypatch):
    """Lambda で秘密値が未設定なら、正しいヘッダーを送っても全リクエストを 403 で拒否する"""
    monkeypatch.setattr(main, "ON_LAMBDA", True)
    monkeypatch.setattr(main, "ORIGIN_VERIFY_SECRET", "")
    client = TestClient(app)
    assert client.get("/healthz", headers={"x-origin-verify": ""}).status_code == 403
    assert client.get("/healthz", headers={"x-origin-verify": SECRET}).status_code == 403


def test_local_dev_not_gated(monkeypatch):
    """ローカル（Lambda 以外）では従来どおり素通しする"""
    monkeypatch.setattr(main, "ON_LAMBDA", False)
    monkeypatch.setattr(main, "ORIGIN_VERIFY_SECRET", "")
    assert TestClient(app).get("/healthz").status_code == 200
