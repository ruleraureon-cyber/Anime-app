"""Model choice by task complexity. Routing and simple answers use the fast model; complex coaching uses the stronger one."""

FAST_MODEL = "claude-haiku-5-5"
STRONG_MODEL = "claude-opus-5-5"

# USD per million tokens: (input, output, cache read). Used for cost tracking and the budget guard.
PRICES = {
    FAST_MODEL: (0.10, 0.50, 0.01),
    STRONG_MODEL: (4.00, 20.00, 0.20),
}


def cost_usd(model: str, input_tokens: int, output_tokens: int, cache_read_tokens: int = 0) -> float:
    pin, pout, pcache = PRICES.get(model, PRICES[STRONG_MODEL])
    return round((input_tokens * pin + output_tokens * pout + cache_read_tokens * pcache) / 1_000_000, 6)
