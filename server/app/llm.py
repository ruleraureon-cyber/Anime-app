"""Claude API calls: a cheap router, then one specialist answer with structured JSON output."""
import json
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import anthropic

from .content import CHANGE_KINDS, SPECIALISTS, routes
from .models import FAST_MODEL, STRONG_MODEL, cost_usd

PROMPTS = json.loads((Path(__file__).parent / "prompts.json").read_text())


@dataclass
class Usage:
    model: str
    input_tokens: int = 0
    output_tokens: int = 0
    cache_read_tokens: int = 0

    @property
    def cost(self) -> float:
        return cost_usd(self.model, self.input_tokens, self.output_tokens, self.cache_read_tokens)


@dataclass
class Answer:
    reply: str
    actions: list[dict]
    specialist: str
    usage: list[Usage]
    refused: bool = False


ROUTER_SCHEMA = {
    "type": "object",
    "properties": {
        "specialist": {"type": "string", "enum": list(SPECIALISTS)},
        "complexity": {"type": "string", "enum": ["simple", "complex"]},
    },
    "required": ["specialist", "complexity"],
    "additionalProperties": False,
}


def answer_schema() -> dict:
    return {
        "type": "object",
        "properties": {
            "reply": {"type": "string"},
            "actions": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "type": {"type": "string", "enum": ["navigate", "apply"]},
                        "route": {"type": "string", "enum": ["", *routes().keys()]},
                        "change_kind": {"type": "string", "enum": ["", *CHANGE_KINDS]},
                        "days": {"type": "integer"},
                        "label": {"type": "string"},
                    },
                    "required": ["type", "route", "change_kind", "days", "label"],
                    "additionalProperties": False,
                },
            },
        },
        "required": ["reply", "actions"],
        "additionalProperties": False,
    }


def _usage(model: str, r) -> Usage:
    u = r.usage
    return Usage(model, getattr(u, "input_tokens", 0) or 0, getattr(u, "output_tokens", 0) or 0, getattr(u, "cache_read_input_tokens", 0) or 0)


def _text(r) -> str:
    return next((b.text for b in r.content if getattr(b, "type", "") == "text"), "")


class Claude:
    def __init__(self, api_key: str):
        self.client = anthropic.Anthropic(api_key=api_key, max_retries=2, timeout=40.0)

    def route(self, message: str) -> tuple[str, str, Usage]:
        r = self.client.messages.create(
            model=FAST_MODEL,
            max_tokens=300,
            system=PROMPTS["router"]["system"],
            messages=[{"role": "user", "content": message[:1000]}],
            output_config={"effort": "low", "format": {"type": "json_schema", "schema": ROUTER_SCHEMA}},
        )
        usage = _usage(FAST_MODEL, r)
        if r.stop_reason == "refusal":
            return "guide", "simple", usage
        data = json.loads(_text(r) or "{}")
        return data.get("specialist", "guide"), data.get("complexity", "simple"), usage

    def answer(self, specialist: str, complexity: str, message: str, history: list[dict], context: dict) -> tuple[dict, Usage, bool]:
        strong = complexity == "complex" and PROMPTS.get(specialist, {}).get("tier") != "fast"
        model = STRONG_MODEL if strong else FAST_MODEL
        allowed = "\n".join(f"{k} = {v}" for k, v in routes().items())
        system = [
            # Stable prefix (rules + route list) is cached across users; specialist text and context come after it.
            {"type": "text", "text": PROMPTS["base"]["system"] + "\n\nAllowed routes:\n" + allowed, "cache_control": {"type": "ephemeral"}},
            {"type": "text", "text": PROMPTS[specialist]["system"]},
        ]
        msgs = []
        for h in history[-8:]:
            role = "assistant" if h.get("role") == "assistant" else "user"
            text = str(h.get("text", ""))[:1500]
            if text and (not msgs or msgs[-1]["role"] != role):
                msgs.append({"role": role, "content": text})
        while msgs and msgs[0]["role"] != "user":
            msgs.pop(0)
        if msgs and msgs[-1]["role"] == "user":
            msgs.pop()  # the current message is sent below with context
        msgs.append({"role": "user", "content": f"<context>{json.dumps(context, ensure_ascii=False)[:6000]}</context>\n\n{message}"})
        kwargs = dict(model=model, max_tokens=4000, system=system, messages=msgs,
                      output_config={"effort": "medium" if strong else "low", "format": {"type": "json_schema", "schema": answer_schema()}})
        if strong:
            # A false-positive safety decline is retried server-side on Anthropic's recommended fallback model.
            r = self.client.beta.messages.create(betas=["server-side-fallback-2026-07-01"], fallbacks="default", **kwargs)
        else:
            r = self.client.messages.create(**kwargs)
        usage = _usage(model, r)
        if r.stop_reason == "refusal":
            return {}, usage, True
        if r.stop_reason == "max_tokens":
            return {}, usage, False
        return json.loads(_text(r) or "{}"), usage, False


@lru_cache
def get_claude(api_key: str) -> Claude:
    return Claude(api_key)
