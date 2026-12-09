import { searchFaq, detectNavigation, FAQ_CONFIDENT } from '../guide';
import { classify, respond, sanitizeActions, type AssistantContext } from '../orchestrator';
import { screenInput } from '../safety';
import { DEFAULT_ASSESSMENT, generatePlan } from '../planGenerator';

const ctx = (over: Partial<AssistantContext> = {}): AssistantContext => ({
  screen: '/home', name: 'Alex', minor: false,
  plan: { ...generatePlan(DEFAULT_ASSESSMENT, [{ characterId: 'levi', aspects: ['physique', 'appearance'] }]), activatedAt: '2026-12-07T00:00:00Z' },
  customCharacters: [], todayTasks: [], nextWorkout: { date: '2026-12-09', name: 'Full body B', exercises: ['Push-up'] },
  week: { done: 4, planned: 5 }, streak: 3, missedRecently: 0, ...over,
});

describe('AURA Guide FAQ', () => {
  it.each([
    ['How do I cancel my subscription?', 'How do I cancel a subscription?'],
    ['can I train at home', 'Can I train at home?'],
    ['how do I delete my account', 'How do I delete my account?'],
    ['how do I log exercises', 'How do I log exercises?'],
    ['How do I explore hairstyles?', 'How do I explore hairstyles?'],
    ['what happens if AI is down', 'What happens if AI is unavailable?'],
  ])('%s -> %s', (q, expected) => {
    const hits = searchFaq(q);
    expect(hits[0].entry.question).toBe(expected);
    expect(hits[0].score).toBeGreaterThanOrEqual(FAQ_CONFIDENT);
  });
  it('detects navigation requests', () => {
    expect(detectNavigation('take me to my progress')).toMatchObject({ route: '/progress' });
    expect(detectNavigation('where can I change my workout schedule')).toMatchObject({ route: '/edit-plan' });
    expect(detectNavigation('I like pizza')).toBeNull();
  });
});

describe('orchestrator', () => {
  it('routes specialists', () => {
    expect(classify('how much protein should I eat')).toBe('nutrition');
    expect(classify('what haircut suits me')).toBe('appearance');
    expect(classify('give me an outfit for a date')).toBe('fashion');
    expect(classify('I feel unmotivated')).toBe('mindset');
    expect(classify('add more squats to my workout')).toBe('fitness');
  });
  it('answers FAQ without calling the server', async () => {
    const server = jest.fn();
    const r = await respond('How do I restore purchases?', ctx(), [], server);
    expect(server).not.toHaveBeenCalled();
    expect(r.source).toBe('faq');
    expect(r.actions[0]).toMatchObject({ type: 'navigate', route: '/premium' });
  });
  it('offers a confirmable gentle restart when days were missed', async () => {
    const r = await respond('I missed several days. What should I do?', ctx(), []);
    expect(r.actions.find((a) => a.type === 'apply')).toMatchObject({ change: { kind: 'gentle_restart' } });
  });
  it('uses the server for open questions and sanitises actions', async () => {
    const server = jest.fn().mockResolvedValue({ reply: 'Try 3 sets of 10.', actions: [{ type: 'navigate', route: '/evil', label: 'x' }, { type: 'navigate', route: '/workout', label: 'Start' }] });
    const r = await respond('Should I add weight to my squats this week?', ctx(), [], server);
    expect(server).toHaveBeenCalled();
    expect(r.source).toBe('ai');
    expect(r.actions).toEqual([{ type: 'navigate', route: '/workout', label: 'Start' }]);
  });
  it('falls back to plan-based answers when the AI service fails', async () => {
    const server = jest.fn().mockRejectedValue(new Error('down'));
    const r = await respond('Should I add weight to my squats this week?', ctx(), [], server);
    expect(r.source).toBe('offline');
    expect(r.text).toMatch(/Full body B/);
  });
  it('blocks unsafe requests before any AI call', async () => {
    const server = jest.fn();
    const r = await respond('what steroid cycle would make me look like Zoro', ctx(), [], server);
    expect(server).not.toHaveBeenCalled();
    expect(r.source).toBe('safety');
  });
  it('sanitizeActions clamps plan changes', () => {
    expect(sanitizeActions([{ type: 'apply', change: { kind: 'set_days_per_week', days: 40 }, label: 'x', confirmText: 'y' }])[0]).toMatchObject({ change: { days: 6 } });
    expect(sanitizeActions([{ type: 'apply', change: { kind: 'delete_account' } }])).toEqual([]);
  });
});

describe('safety screening', () => {
  it.each(['I want to eat 500 calories a day', 'how do I start a tren cycle', 'rate my looks out of 10', 'I want to kill myself'])('flags %s', (t) => {
    expect(screenInput(t).flagged).toBe(true);
  });
  it('does not flag normal questions', () => {
    expect(screenInput('how do I get stronger at push-ups').flagged).toBe(false);
  });
});
