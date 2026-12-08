/** Declarative config for every admin section. Access is enforced by Postgres RLS; `minRole` only hides UI. */
export type Role = 'editor' | 'admin';
export type FieldType = 'text' | 'textarea' | 'json' | 'bool' | 'tags' | 'date' | 'select';
export interface Field { key: string; label: string; type: FieldType; options?: string[]; readOnly?: boolean }
export interface Resource {
  id: string;
  label: string;
  table: string;
  pk: string;
  minRole: Role;
  columns: string[];
  search?: string[];
  order?: { column: string; ascending: boolean };
  fields?: Field[];      // omitted → read-only
  canCreate?: boolean;
  canDelete?: boolean;
  note?: string;
}

export const RESOURCES: Resource[] = [
  {
    id: 'characters', label: 'Characters', table: 'characters', pk: 'id', minRole: 'editor', columns: ['id', 'name', 'series', 'published'],
    search: ['name', 'series'], order: { column: 'name', ascending: true }, canCreate: true,
    note: 'Keep canon (what the source shows) and interpretation (real-world advice) separate. Only original or licensed art may be attached.',
    fields: [
      { key: 'id', label: 'ID (slug)', type: 'text' }, { key: 'name', label: 'Name', type: 'text' }, { key: 'series', label: 'Series', type: 'text' },
      { key: 'gender', label: 'Gender', type: 'select', options: ['male', 'female', 'any'] }, { key: 'tagline', label: 'Tagline', type: 'text' },
      { key: 'tags', label: 'Tags', type: 'tags' }, { key: 'accent', label: 'Accent colours', type: 'tags' },
      { key: 'canon', label: 'Canon (source material)', type: 'json' }, { key: 'interpretation', label: 'AURA interpretation', type: 'json' },
      { key: 'realism', label: 'Realism', type: 'json' }, { key: 'hints', label: 'Plan hints', type: 'json' }, { key: 'similar_ids', label: 'Similar character IDs', type: 'tags' },
      { key: 'published', label: 'Published', type: 'bool' },
    ],
  },
  {
    id: 'assets', label: 'Licensed assets', table: 'licensed_assets', pk: 'id', minRole: 'editor', columns: ['character_id', 'source', 'licence', 'licence_expires', 'approved'],
    order: { column: 'created_at', ascending: false }, canCreate: true, canDelete: true,
    note: 'Record the licence for every image. Unapproved assets are never shown in the app.',
    fields: [
      { key: 'character_id', label: 'Character ID', type: 'text' }, { key: 'storage_path', label: 'Storage path (character-art bucket)', type: 'text' },
      { key: 'source', label: 'Source', type: 'select', options: ['original', 'licensed'] }, { key: 'licence', label: 'Licence / agreement reference', type: 'text' },
      { key: 'licence_expires', label: 'Licence expires', type: 'date' }, { key: 'attribution', label: 'Attribution', type: 'text' }, { key: 'approved', label: 'Approved', type: 'bool' },
    ],
  },
  {
    id: 'faq', label: 'FAQ questions', table: 'faq_questions', pk: 'id', minRole: 'editor', columns: ['id', 'category', 'question', 'route', 'published'],
    search: ['question', 'category'], order: { column: 'category', ascending: true }, canCreate: true, canDelete: true,
    note: 'Answers are edited in "FAQ answers". Route must be one of the app routes (e.g. /progress) or empty.',
    fields: [
      { key: 'id', label: 'ID', type: 'text' }, { key: 'category', label: 'Category', type: 'text' }, { key: 'question', label: 'Question', type: 'text' },
      { key: 'keywords', label: 'Search keywords', type: 'tags' }, { key: 'route', label: 'Open screen (route)', type: 'text' }, { key: 'published', label: 'Published', type: 'bool' },
    ],
  },
  {
    id: 'faq-answers', label: 'FAQ answers', table: 'faq_answers', pk: 'question_id', minRole: 'editor', columns: ['question_id', 'answer'],
    search: ['answer', 'question_id'], canCreate: true,
    fields: [{ key: 'question_id', label: 'Question ID', type: 'text' }, { key: 'answer', label: 'Answer', type: 'textarea' }],
  },
  {
    id: 'exercises', label: 'Exercises', table: 'exercises', pk: 'id', minRole: 'editor', columns: ['id', 'published', 'updated_at'], search: ['id'],
    order: { column: 'id', ascending: true }, canCreate: true,
    fields: [{ key: 'id', label: 'ID', type: 'text' }, { key: 'data', label: 'Exercise (steps, cues, regression…)', type: 'json' }, { key: 'published', label: 'Published', type: 'bool' }],
  },
  {
    id: 'content', label: 'App content', table: 'app_content', pk: 'key', minRole: 'editor', columns: ['key', 'updated_at'],
    note: 'Hairstyles, styles, meals, habits, care routines and mindset practices.',
    fields: [{ key: 'key', label: 'Key', type: 'text', readOnly: true }, { key: 'data', label: 'Data', type: 'json' }],
  },
  {
    id: 'challenges', label: 'Challenges', table: 'challenges', pk: 'id', minRole: 'editor', columns: ['title', 'starts_on', 'ends_on', 'published'],
    order: { column: 'starts_on', ascending: false }, canCreate: true, canDelete: true,
    fields: [
      { key: 'title', label: 'Title', type: 'text' }, { key: 'description', label: 'Description', type: 'textarea' },
      { key: 'starts_on', label: 'Starts', type: 'date' }, { key: 'ends_on', label: 'Ends', type: 'date' }, { key: 'rules', label: 'Rules', type: 'json' }, { key: 'published', label: 'Published', type: 'bool' },
    ],
  },
  {
    id: 'reports', label: 'Reports', table: 'content_reports', pk: 'id', minRole: 'editor', columns: ['target_type', 'target_id', 'reason', 'status', 'created_at'],
    order: { column: 'created_at', ascending: false },
    fields: [{ key: 'reason', label: 'Reason', type: 'textarea', readOnly: true }, { key: 'status', label: 'Status', type: 'select', options: ['open', 'actioned', 'dismissed'] }],
  },
  {
    id: 'prompts', label: 'AI prompts', table: 'ai_prompts', pk: 'id', minRole: 'admin', columns: ['id', 'model_tier', 'version', 'updated_at'],
    note: 'Edits here are stored for review; the server reads prompts from server/app/prompts.json at deploy time.',
    fields: [{ key: 'id', label: 'ID', type: 'text', readOnly: true }, { key: 'system_prompt', label: 'System prompt', type: 'textarea' }, { key: 'model_tier', label: 'Model tier', type: 'select', options: ['fast', 'standard'] }],
  },
  { id: 'usage', label: 'AI usage & cost', table: 'admin_ai_usage_daily', pk: 'day', minRole: 'admin', columns: ['day', 'kind', 'specialist', 'model', 'calls', 'input_tokens', 'output_tokens', 'cache_hits', 'cost_usd'], order: { column: 'day', ascending: false }, note: 'Aggregates only. Message content is never shown here.' },
  { id: 'subs', label: 'Subscriptions', table: 'admin_subscription_summary', pk: 'status', minRole: 'admin', columns: ['status', 'period', 'subscribers'] },
  { id: 'sub-events', label: 'Subscription events', table: 'subscription_events', pk: 'id', minRole: 'admin', columns: ['received_at', 'provider', 'event_type', 'product_id', 'period', 'price_cents', 'currency'], order: { column: 'received_at', ascending: false } },
  { id: 'errors', label: 'Errors', table: 'error_logs', pk: 'id', minRole: 'admin', columns: ['created_at', 'source', 'message'], order: { column: 'created_at', ascending: false } },
];
