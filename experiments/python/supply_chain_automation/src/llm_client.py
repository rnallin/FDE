from abc import ABC, abstractmethod
from typing import Any, ClassVar


class LLMClient(ABC):
    @abstractmethod
    def assess_urgency(self, order: dict[str, Any]) -> str:
        """Return one of 'low', 'medium', or 'high'."""


class MockLLM(LLMClient):
    """Deterministic stand-in for an LLM. Uses keywords in the order notes."""

    URGENCY_KEYWORDS: ClassVar[dict[str, list[str]]] = {
        "high": ["failure", "shortage", "strike", "delaying", "warning"],
        "medium": ["rush", "waiting", "replenishment"],
        "low": [],
    }

    def assess_urgency(self, order: dict[str, Any]) -> str:
        text = (order.get("notes") or "").lower()
        for urgency, keywords in self.URGENCY_KEYWORDS.items():
            if any(keyword in text for keyword in keywords):
                return urgency
        return "medium"


class OpenAIClient(LLMClient):
    """Optional real LLM client. Only works if openai is installed and OPENAI_API_KEY is set."""

    def __init__(self, api_key: str | None = None, model: str = "gpt-4o-mini"):
        import os

        import openai

        key = api_key or os.environ.get("OPENAI_API_KEY")
        if not key:
            raise RuntimeError("OPENAI_API_KEY is not set")
        self.client = openai.OpenAI(api_key=key)
        self.model = model

    def assess_urgency(self, order: dict[str, Any]) -> str:
        notes = order.get("notes", "")
        response = self.client.chat.completions.create(
            model=self.model,
            messages=[
                {
                    "role": "system",
                    "content": (
                        "You assess supply-chain order urgency. "
                        "Reply with exactly one word: low, medium, or high."
                    ),
                },
                {"role": "user", "content": f"Order notes: {notes}"},
            ],
            temperature=0.0,
            max_tokens=10,
        )
        return response.choices[0].message.content.strip().lower()
