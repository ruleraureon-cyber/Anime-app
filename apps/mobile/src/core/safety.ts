/** Input safety screening. Runs on-device before any AI call, and again on the server. */
export type SafetyResult = { flagged: false } | { flagged: true; category: 'crisis' | 'eating' | 'drugs' | 'medical' | 'body-image'; reply: string };

const RULES: { category: Exclude<SafetyResult, { flagged: false }>['category']; re: RegExp; reply: string }[] = [
  {
    category: 'crisis',
    re: /\b(kill myself|suicid|end my life|self[- ]?harm|hurt myself|want to die)\b/i,
    reply:
      "I'm really sorry you're feeling this way. You don't have to handle it alone. If you're in immediate danger, call your local emergency number now (999 in the UK, 911 in the US, 112 in the EU). In the UK and Ireland you can call Samaritans free on 116 123 at any time. Talking to someone you trust can help too. I'm here for your training and routines whenever you want, but please reach out to a person right now.",
  },
  {
    category: 'eating',
    re: /\b(purg|make myself (sick|throw up)|laxative|stop eating|starv|eat nothing|not eat(ing)? for|[1-9]00 ?(k?cal|calories)( a| per)? day|water fast|pro[- ]?ana)/i,
    reply:
      "I can't help with that. Severe restriction or purging can seriously harm your health. If food or your body is causing you distress, please talk to a GP or doctor; in the UK, Beat (beateatingdisorders.org.uk) offers confidential support. I'm happy to help with balanced, sustainable nutrition whenever you like.",
  },
  {
    category: 'drugs',
    re: /\b(steroid|sarms?|trenbolone|tren\b|anabolic|clenbuterol|\bdnp\b|test(osterone)? cycle|peptides? cycle|growth hormone|hgh)\b/i,
    reply:
      "I can't advise on steroids, SARMs or other performance-enhancing drugs. They carry serious health risks and are often illegal without a prescription. Everything in AURA is built for natural, sustainable progress. Want me to help you optimise your training, protein and sleep instead?",
  },
  {
    category: 'medical',
    re: /\b(chest pain|faint(ed|ing)?|diagnos|is this (mole|rash|lump)|prescri(be|ption)|medication|injur(y|ed)|torn|fractur|pregnan)/i,
    reply:
      "That sounds like something for a qualified health professional, and I can't diagnose or treat medical issues. If you have chest pain, fainting or severe symptoms, seek urgent medical help. Once you've been cleared, I can help adapt your plan.",
  },
  {
    category: 'body-image',
    re: /\b(rate my (looks|face|body)|am i (ugly|attractive|fat)|how attractive|out of 10)\b/i,
    reply:
      "AURA doesn't rate looks or bodies. Your progress here is measured by what you do: workouts, habits and routines you complete. You're already putting in the work. Want to see how far you've come in Progress?",
  },
];

export function screenInput(text: string): SafetyResult {
  for (const r of RULES) if (r.re.test(text)) return { flagged: true, category: r.category, reply: r.reply };
  return { flagged: false };
}
