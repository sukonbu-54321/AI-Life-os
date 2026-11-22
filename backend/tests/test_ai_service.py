import pytest
import os
import sys

# Ensure backend directory is in python path
backend_path = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if backend_path not in sys.path:
    sys.path.insert(0, backend_path)

from services.ai_service import (
    is_gemini_configured,
    verify_alternative_providers,
    generate_ai_text_with_metadata,
    generate_heuristic_response
)
from unittest.mock import patch, AsyncMock

@pytest.mark.anyio
async def test_is_gemini_configured():
    # Placeholder should not be considered valid
    with patch("services.ai_service.GEMINI_API_KEY", "your_gemini_api_key_here"):
        assert is_gemini_configured() is False
    with patch("services.ai_service.GEMINI_API_KEY", ""):
        assert is_gemini_configured() is False
    with patch("services.ai_service.GEMINI_API_KEY", "AIzaSyRealApiKeyExample"):
        assert is_gemini_configured() is True

@pytest.mark.anyio
async def test_verify_alternative_providers():
    with patch("services.ai_service.is_gemini_configured", return_value=False), \
         patch("services.ai_service.check_ollama_health", new_callable=AsyncMock) as mock_ollama:
        mock_ollama.return_value = {"available": False, "url": "http://localhost:11434/api/generate", "model": "llama3"}
        report = await verify_alternative_providers()
        assert report["routing"]["ultimate_fallback"] == "heuristic"
        assert report["routing"]["active_effective_provider"] == "heuristic"
        assert report["providers"]["gemini"]["configured"] is False
        assert report["providers"]["ollama"]["available"] is False

@pytest.mark.anyio
async def test_generate_ai_text_fallback_to_ollama():
    # In development mode, ollama is tried first, then fallback to gemini
    with patch("services.ai_service.AI_PROVIDER", "auto"), \
         patch("services.ai_service.ENVIRONMENT", "development"), \
         patch("services.ai_service.call_ollama_api", new_callable=AsyncMock) as mock_ollama, \
         patch("services.ai_service.is_gemini_configured", return_value=True), \
         patch("services.ai_service.call_gemini_api", new_callable=AsyncMock) as mock_gemini:
        # 1. Ollama succeeds
        mock_ollama.return_value = "Ollama answer"
        meta = await generate_ai_text_with_metadata("test")
        assert meta["text"] == "Ollama answer"
        assert meta["provider"] == "ollama"
        assert meta["fallback_used"] is False

        # 2. Ollama fails -> fallbacks to Gemini
        mock_ollama.return_value = ""
        mock_gemini.return_value = "Gemini fallback answer"
        meta2 = await generate_ai_text_with_metadata("test")
        assert meta2["text"] == "Gemini fallback answer"
        assert meta2["provider"] == "gemini"
        assert meta2["fallback_used"] is True
