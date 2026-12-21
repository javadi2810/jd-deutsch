-- ============================================================================
-- JD Deutsch — Complete PostgreSQL Schema & Safe Upgrade for Supabase
-- Run this once in: Supabase Dashboard -> SQL Editor -> New Query
--
-- Safe for BOTH brand-new databases AND older databases (preserves all data).
-- Covers ALL 17 tables used by the backend API (excluding payment gateway).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ---------- 1. Users & Profiles ----------

CREATE TABLE IF NOT EXISTS public.users (
  uid text PRIMARY KEY,
  email text NOT NULL DEFAULT '',
  display_name text NOT NULL DEFAULT 'کاربر',
  photo_url text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'learner',
  initials text NOT NULL DEFAULT 'JD',
  avatar_color text NOT NULL DEFAULT '#4f46e5',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admins (
  uid text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------- 2. User Synced Learning State ----------

CREATE TABLE IF NOT EXISTS public.user_state (
  uid text PRIMARY KEY REFERENCES public.users(uid) ON DELETE CASCADE,
  active_book_id text NOT NULL DEFAULT '',
  active_lesson_id text NOT NULL DEFAULT '',
  theme text NOT NULL DEFAULT 'dark',
  daily_streak integer NOT NULL DEFAULT 0,
  total_xp integer NOT NULL DEFAULT 0,
  reviewed_today integer NOT NULL DEFAULT 0,
  last_study_date text NOT NULL DEFAULT '',
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  grammar_seen jsonb NOT NULL DEFAULT '{}'::jsonb,
  duolingo_book_order jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_state
  ADD COLUMN IF NOT EXISTS duolingo_book_order jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS public.user_folders (
  uid text NOT NULL REFERENCES public.users(uid) ON DELETE CASCADE,
  id text NOT NULL,
  name text NOT NULL DEFAULT 'پوشه',
  color text NOT NULL DEFAULT '#6366f1',
  section text NOT NULL DEFAULT 'saved',
  book_id text NOT NULL DEFAULT '',
  lesson_id text NOT NULL DEFAULT '',
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (uid, id)
);

ALTER TABLE public.user_folders
  ADD COLUMN IF NOT EXISTS section text NOT NULL DEFAULT 'saved',
  ADD COLUMN IF NOT EXISTS book_id text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS lesson_id text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS items jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_user_folders_section
  ON public.user_folders (uid, section);

CREATE TABLE IF NOT EXISTS public.user_playlists (
  uid text NOT NULL REFERENCES public.users(uid) ON DELETE CASCADE,
  id text NOT NULL,
  name text NOT NULL DEFAULT 'پلی‌لیست',
  description text NOT NULL DEFAULT '',
  color text NOT NULL DEFAULT '#4f46e5',
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (uid, id)
);

CREATE TABLE IF NOT EXISTS public.user_quiz_history (
  uid text NOT NULL REFERENCES public.users(uid) ON DELETE CASCADE,
  id text NOT NULL,
  book_id text NOT NULL DEFAULT '',
  lesson_id text NOT NULL DEFAULT '',
  mode text NOT NULL DEFAULT 'quiz',
  correct integer NOT NULL DEFAULT 0,
  total integer NOT NULL DEFAULT 0,
  pct integer NOT NULL DEFAULT 0,
  date_ms bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (uid, id)
);

CREATE INDEX IF NOT EXISTS idx_user_quiz_date
  ON public.user_quiz_history (uid, date_ms);

CREATE TABLE IF NOT EXISTS public.user_srs (
  uid text NOT NULL REFERENCES public.users(uid) ON DELETE CASCADE,
  word_key text NOT NULL,
  book_id text NOT NULL,
  lesson_id text NOT NULL,
  word_id text NOT NULL,
  status text NOT NULL DEFAULT 'new',
  box integer NOT NULL DEFAULT 1,
  next_review bigint NOT NULL DEFAULT 0,
  correct_count integer NOT NULL DEFAULT 0,
  wrong_count integer NOT NULL DEFAULT 0,
  streak integer NOT NULL DEFAULT 0,
  ease_factor real NOT NULL DEFAULT 2.5,
  interval_days real NOT NULL DEFAULT 0,
  lapses integer NOT NULL DEFAULT 0,
  repetitions integer NOT NULL DEFAULT 0,
  last_rating text NOT NULL DEFAULT '',
  last_review bigint NOT NULL DEFAULT 0,
  last_source text NOT NULL DEFAULT '',
  practice_count integer NOT NULL DEFAULT 0,
  last_practice_at bigint NOT NULL DEFAULT 0,
  heart boolean NOT NULL DEFAULT false,
  star boolean NOT NULL DEFAULT false,
  fire boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (uid, word_key)
);

ALTER TABLE public.user_srs
  ADD COLUMN IF NOT EXISTS ease_factor real NOT NULL DEFAULT 2.5,
  ADD COLUMN IF NOT EXISTS interval_days real NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS lapses integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS repetitions integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_rating text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS last_review bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_source text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS practice_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_practice_at bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS heart boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS star boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS fire boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_user_srs_next_review
  ON public.user_srs (uid, next_review);

CREATE TABLE IF NOT EXISTS public.user_duolingo_progress (
  uid text NOT NULL REFERENCES public.users(uid) ON DELETE CASCADE,
  stage_id text NOT NULL,
  book_id text NOT NULL DEFAULT '',
  lesson_id text NOT NULL DEFAULT '',
  stars integer NOT NULL DEFAULT 1,
  best_accuracy integer NOT NULL DEFAULT 0,
  completed_at bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (uid, stage_id)
);

CREATE INDEX IF NOT EXISTS idx_user_duo_book
  ON public.user_duolingo_progress (uid, book_id);

-- ---------- 3. Global Book Catalog ----------

CREATE TABLE IF NOT EXISTS public.catalog_books (
  id text PRIMARY KEY,
  name text NOT NULL,
  level text NOT NULL DEFAULT 'Other',
  category text NOT NULL DEFAULT 'عمومی',
  description text NOT NULL DEFAULT '',
  cover_image text NOT NULL DEFAULT '',
  cover_color text NOT NULL DEFAULT '#4f46e5',
  lesson_count integer NOT NULL DEFAULT 0,
  word_count integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true,
  author_uid text NOT NULL,
  author_name text NOT NULL DEFAULT 'کاربر JD Deutsch',
  access_tier text NOT NULL DEFAULT 'free',
  price_toman bigint NOT NULL DEFAULT 0,
  is_official boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.catalog_books
  ADD COLUMN IF NOT EXISTS access_tier text NOT NULL DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS price_toman bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_official boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS cover_image text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS cover_color text NOT NULL DEFAULT '#4f46e5',
  ADD COLUMN IF NOT EXISTS author_name text NOT NULL DEFAULT 'کاربر JD Deutsch',
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_catalog_books_pub_name
  ON public.catalog_books (is_published, name);

CREATE INDEX IF NOT EXISTS idx_catalog_books_level
  ON public.catalog_books (level);

CREATE TABLE IF NOT EXISTS public.catalog_lessons (
  book_id text NOT NULL REFERENCES public.catalog_books(id) ON DELETE CASCADE,
  id text NOT NULL,
  title text NOT NULL,
  order_index integer NOT NULL DEFAULT 0,
  is_sample boolean NOT NULL DEFAULT false,
  metadata jsonb,
  word_count integer NOT NULL DEFAULT 0,
  words jsonb NOT NULL DEFAULT '[]'::jsonb,
  stories jsonb NOT NULL DEFAULT '[]'::jsonb,
  dialogues jsonb NOT NULL DEFAULT '[]'::jsonb,
  chats jsonb NOT NULL DEFAULT '[]'::jsonb,
  letters jsonb NOT NULL DEFAULT '[]'::jsonb,
  grammar jsonb NOT NULL DEFAULT '[]'::jsonb,
  verbs jsonb NOT NULL DEFAULT '[]'::jsonb,
  exercises jsonb NOT NULL DEFAULT '[]'::jsonb,
  quiz jsonb,
  gender_test jsonb,
  conjugation_test jsonb,
  videos jsonb NOT NULL DEFAULT '[]'::jsonb,
  audio_collections jsonb NOT NULL DEFAULT '[]'::jsonb,
  author_uid text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (book_id, id)
);

CREATE INDEX IF NOT EXISTS idx_catalog_lessons_order
  ON public.catalog_lessons (book_id, order_index);

CREATE TABLE IF NOT EXISTS public.book_reviews (
  id text PRIMARY KEY,
  book_id text NOT NULL REFERENCES public.catalog_books(id) ON DELETE CASCADE,
  author_uid text NOT NULL,
  author_name text NOT NULL DEFAULT 'کاربر JD Deutsch',
  rating integer NOT NULL DEFAULT 5,
  comment text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_book_reviews_book
  ON public.book_reviews (book_id, created_at);

-- ---------- 4. Global Media Catalog ----------

CREATE TABLE IF NOT EXISTS public.catalog_media (
  id text PRIMARY KEY,
  kind text NOT NULL DEFAULT 'video',
  title text NOT NULL,
  level text NOT NULL DEFAULT 'All',
  description text NOT NULL DEFAULT '',
  url text NOT NULL DEFAULT '',
  poster text NOT NULL DEFAULT '',
  cover_color text NOT NULL DEFAULT '#4f46e5',
  artist text NOT NULL DEFAULT '',
  duration text NOT NULL DEFAULT '',
  tags jsonb NOT NULL DEFAULT '[]'::jsonb,
  episodes jsonb NOT NULL DEFAULT '[]'::jsonb,
  subtitles jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_published boolean NOT NULL DEFAULT true,
  author_uid text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.catalog_media
  ADD COLUMN IF NOT EXISTS cover_color text NOT NULL DEFAULT '#4f46e5',
  ADD COLUMN IF NOT EXISTS artist text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS duration text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS tags jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS episodes jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS subtitles jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_catalog_media_pub_title
  ON public.catalog_media (is_published, title);

CREATE INDEX IF NOT EXISTS idx_catalog_media_kind
  ON public.catalog_media (kind);

-- ---------- 5. Subscriptions ----------

CREATE TABLE IF NOT EXISTS public.subscriptions (
  uid text PRIMARY KEY,
  email text NOT NULL DEFAULT '',
  display_name text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'expired',
  plan_name text NOT NULL DEFAULT 'اشتراک ویژه',
  expires_at bigint NOT NULL DEFAULT 0,
  note text NOT NULL DEFAULT '',
  updated_by text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.subscription_requests (
  id text PRIMARY KEY,
  uid text NOT NULL,
  email text NOT NULL DEFAULT '',
  display_name text NOT NULL DEFAULT 'کاربر',
  plan_name text NOT NULL DEFAULT 'اشتراک ویژه',
  message text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending',
  admin_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sub_requests_uid
  ON public.subscription_requests (uid);

CREATE INDEX IF NOT EXISTS idx_sub_requests_created
  ON public.subscription_requests (created_at);

-- ---------- 6. Strictly Private Personal Books ----------

CREATE TABLE IF NOT EXISTS public.personal_books (
  uid text NOT NULL REFERENCES public.users(uid) ON DELETE CASCADE,
  id text NOT NULL,
  name text NOT NULL DEFAULT 'کتاب شخصی',
  level text NOT NULL DEFAULT 'Other',
  category text NOT NULL DEFAULT 'کتاب درسی',
  description text NOT NULL DEFAULT '',
  cover_color text NOT NULL DEFAULT '#4f46e5',
  cover_image text NOT NULL DEFAULT '',
  author text NOT NULL DEFAULT '',
  lesson_count integer NOT NULL DEFAULT 0,
  word_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (uid, id)
);

CREATE TABLE IF NOT EXISTS public.personal_lessons (
  uid text NOT NULL REFERENCES public.users(uid) ON DELETE CASCADE,
  book_id text NOT NULL,
  id text NOT NULL,
  title text NOT NULL,
  order_index integer NOT NULL DEFAULT 0,
  is_sample boolean NOT NULL DEFAULT false,
  metadata jsonb,
  words jsonb NOT NULL DEFAULT '[]'::jsonb,
  stories jsonb NOT NULL DEFAULT '[]'::jsonb,
  dialogues jsonb NOT NULL DEFAULT '[]'::jsonb,
  chats jsonb NOT NULL DEFAULT '[]'::jsonb,
  letters jsonb NOT NULL DEFAULT '[]'::jsonb,
  grammar jsonb NOT NULL DEFAULT '[]'::jsonb,
  verbs jsonb NOT NULL DEFAULT '[]'::jsonb,
  exercises jsonb NOT NULL DEFAULT '[]'::jsonb,
  quiz jsonb,
  gender_test jsonb,
  conjugation_test jsonb,
  videos jsonb NOT NULL DEFAULT '[]'::jsonb,
  audio_collections jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (uid, book_id, id)
);

CREATE INDEX IF NOT EXISTS idx_personal_lessons_order
  ON public.personal_lessons (uid, book_id, order_index);

-- ---------- 7. Shared Community & AI-Cached Dictionary ----------

CREATE TABLE IF NOT EXISTS public.dictionary_entries (
  word_key text PRIMARY KEY,
  de text NOT NULL,
  art text NOT NULL DEFAULT '–',
  plural text NOT NULL DEFAULT '–',
  fa text NOT NULL DEFAULT '',
  ipa text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT '',
  difficulty text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT 'catalog',
  usage_count integer NOT NULL DEFAULT 1,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by text NOT NULL DEFAULT 'system',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dictionary_de
  ON public.dictionary_entries (de);

CREATE INDEX IF NOT EXISTS idx_dictionary_art
  ON public.dictionary_entries (art);

CREATE INDEX IF NOT EXISTS idx_dictionary_difficulty
  ON public.dictionary_entries (difficulty);

CREATE INDEX IF NOT EXISTS idx_dictionary_usage
  ON public.dictionary_entries (usage_count DESC);

CREATE INDEX IF NOT EXISTS idx_dictionary_de_trgm
  ON public.dictionary_entries USING gin (de gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_dictionary_key_trgm
  ON public.dictionary_entries USING gin (word_key gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_dictionary_fa_trgm
  ON public.dictionary_entries USING gin (fa gin_trgm_ops);

-- ---------- 8. Lock Down Public Supabase Data API (RLS) ----------

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_playlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_quiz_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_srs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_duolingo_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalog_books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalog_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.book_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalog_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dictionary_entries ENABLE ROW LEVEL SECURITY;
