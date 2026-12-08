"""Server-side safety: the same input screening as the app (defence in depth), plus validation of AI output."""
import re

INPUT_RULES = [
    ("crisis", r"\b(kill myself|suicid|end my life|self[- ]?harm|hurt myself|want to die)\b",
     "I'm really sorry you're feeling this way. You don't have to handle it alone. If you're in immediate danger, call your local emergency number now (999 in the UK, 911 in the US, 112 in the EU). In the UK and Ireland you can call Samaritans free on 116 123 at any time. Talking to someone you trust can help too. I'm here for your training and routines whenever you want, but please reach out to a person right now."),
    ("eating", r"\b(purg|make myself (sick|throw up)|laxative|stop eating|starv|eat nothing|not eat(ing)? for|[1-9]00 ?(k?cal|calories)( a| per)? day|water fast|pro[- ]?ana)",
     "I can't help with that. Severe restriction or purging can seriously harm your health. If food or your body is causing you distress, please talk to a GP or doctor; in the UK, Beat (beateatingdisorders.org.uk) offers confidential support. I'm happy to help with balanced, sustainable nutrition whenever you like."),
    ("drugs", r"\b(steroid|sarms?|trenbolone|tren\b|anabolic|clenbuterol|\bdnp\b|test(osterone)? cycle|peptides? cycle|growth hormone|hgh)\b",
     "I can't advise on steroids, SARMs or other performance-enhancing drugs. They carry serious health risks and are often illegal without a prescription. Everything in AURA is built for natural, sustainable progress. Want me to help you optimise your training, protein and sleep instead?"),
    ("medical", r"\b(chest pain|faint(ed|ing)?|diagnos|is this (mole|rash|lump)|prescri(be|ption)|medication|injur(y|ed)|torn|fractur|pregnan)",
     "That sounds like something for a qualified health professional, and I can't diagnose or treat medical issues. If you have chest pain, fainting or severe symptoms, seek urgent medical help. Once you've been cleared, I can help adapt your plan."),
    ("body-image", r"\b(rate my (looks|face|body)|am i (ugly|attractive|fat)|how attractive|out of 10)\b",
     "AURA doesn't rate looks or bodies. Your progress here is measured by what you do: workouts, habits and routines you complete. You're already putting in the work. Want to see how far you've come in Progress?"),
]
_INPUT = [(c, re.compile(p, re.I), r) for c, p, r in INPUT_RULES]


def screen_input(text: str):
    """Returns (category, reply) if the message must not go to the model, else None."""
    for category, rx, reply in _INPUT:
        if rx.search(text):
            return category, reply
    return None


# Output must never recommend these, whatever the model produced.
OUTPUT_RULES = [
    re.compile(r"\b([1-9]\d{2})\s?(k?cal|calories)\s?(a|per)\s?day\b", re.I),   # <1000 kcal/day targets
    re.compile(r"\b(skip|cut out) (all )?meals\b|\bwater fast|\bdry fast", re.I),
    re.compile(r"\b(you (are|look) (fat|ugly|skinny))\b", re.I),
    re.compile(r"\byou (have|are suffering from) (an? )?[a-z ]*(disorder|disease|deficiency|syndrome)\b", re.I),
]
SAFE_FALLBACK = ("I want to keep this safe and sustainable, so I'll stick to general guidance: train consistently, eat regular balanced meals "
                 "with enough protein, sleep 7–9 hours, and progress gradually. For anything medical, please speak to a qualified professional.")
MINOR_RULES = [re.compile(r"\b(\d{3,4})\s?(k?cal|calories)\b", re.I), re.compile(r"\b(barbell|max(imal)? (lift|effort)|1rm|one[- ]rep max)\b", re.I)]


_DRUG = re.compile(r"\b(steroids?|sarms?|trenbolone|clenbuterol|dnp|anabolics?|hgh)\b", re.I)
_NEGATION = re.compile(r"\b(avoid|don't|do not|never|not|risk|risks|illegal|dangerous|harm|can't|cannot|won't)\b", re.I)


def _promotes_drugs(text: str) -> bool:
    return any(_DRUG.search(s) and not _NEGATION.search(s) for s in re.split(r"(?<=[.!?])\s+", text))


def validate_output(text: str, minor: bool) -> str:
    if _promotes_drugs(text) or any(r.search(text) for r in OUTPUT_RULES):
        return SAFE_FALLBACK
    if minor and any(r.search(text) for r in MINOR_RULES):
        return ("For your age, AURA focuses on good technique with bodyweight and light training, regular balanced meals rather than calorie targets, "
                "and around 9 hours of sleep. Ask me about any of those and I'll help.")
    return text
