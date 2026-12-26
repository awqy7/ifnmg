import unittest
from unittest.mock import AsyncMock, patch

from app.services.ai_service import AIProvider, AIService


class AIServiceTests(unittest.IsolatedAsyncioTestCase):
    def test_groq_uses_current_model_and_low_reasoning(self):
        service = AIService()

        with patch("app.config.settings.GROQ_MODEL", "openai/gpt-oss-20b"):
            kwargs = service._build_litellm_kwargs(AIProvider.GROQ, api_key="test-key")

        self.assertEqual(kwargs["model"], "groq/openai/gpt-oss-20b")
        self.assertEqual(kwargs["reasoning_effort"], "low")
        self.assertFalse(kwargs["include_reasoning"])

    async def test_error_log_excludes_external_message(self):
        from unittest.mock import AsyncMock, Mock
        error = RuntimeError("enunciado privado")
        error.status_code = 503
        provider = Mock(acompletion=AsyncMock(side_effect=error))
        with patch.dict("sys.modules", {"litellm": provider}), self.assertLogs(
                "app.services.ai_service", level="ERROR") as logs:
            with self.assertRaises(RuntimeError):
                await AIService().chat(messages=[{"role": "user", "content": "teste"}],
                                       provider=AIProvider.GROQ, api_key="fixture")
        self.assertNotIn("enunciado privado", str(logs.output))
        self.assertIn("503", str(logs.output))

    async def test_provider_rejects_empty_response(self):
        service = AIService()
        service.chat = AsyncMock(return_value="")

        result = await service.test_provider(AIProvider.GROQ, "test-key")

        self.assertFalse(result["success"])
        self.assertIn("sem conteúdo", result["error"])


if __name__ == "__main__":
    unittest.main()
