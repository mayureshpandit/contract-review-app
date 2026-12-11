-- Contract Review: Supabase schema (tables, index, view, grants, RLS).
-- Run once in the Supabase SQL editor of a new project. No auth: the app has no login.

-- Feedback: anonymous inserts only
create table public.feedback (
  id bigint generated always as identity primary key,
  rating smallint not null check (rating between 1 and 5),
  feedback text not null check (char_length(btrim(feedback)) between 1 and 2000),
  name text check (name is null or char_length(name) <= 100),
  email text check (email is null or (char_length(email) <= 254 and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$')),
  created_at timestamptz not null default now()
);

alter table public.feedback enable row level security;

revoke all on public.feedback from anon, authenticated;
grant insert (rating, feedback, name, email) on public.feedback to anon, authenticated;

create policy "Anyone can submit feedback"
  on public.feedback for insert
  to anon, authenticated
  with check (rating between 1 and 5);

-- Chat messages: anonymous insert and read, no update or delete
create table public.chat_messages (
  id bigint generated always as identity primary key,
  contract_name text not null check (char_length(btrim(contract_name)) between 1 and 200),
  question text not null check (char_length(question) between 1 and 4000),
  response text not null check (char_length(response) <= 20000),
  citation text[],
  reasoning text check (reasoning is null or char_length(reasoning) <= 20000),
  created_at timestamptz not null default now()
);

create index chat_messages_contract_created_idx
  on public.chat_messages (contract_name, created_at);

alter table public.chat_messages enable row level security;

revoke all on public.chat_messages from anon, authenticated;
grant insert (contract_name, question, response, citation, reasoning) on public.chat_messages to anon, authenticated;
grant select on public.chat_messages to anon, authenticated;

create policy "Anyone can save chat messages"
  on public.chat_messages for insert
  to anon, authenticated
  with check (char_length(btrim(contract_name)) > 0);

create policy "Anyone can read chat messages"
  on public.chat_messages for select
  to anon, authenticated
  using (true);

-- History list: one row per contract. security_invoker makes it obey the
-- chat_messages SELECT policy above instead of the view owner's rights.
create view public.chat_contracts
  with (security_invoker = true) as
  select contract_name,
         count(*)::int as question_count,
         max(created_at) as last_message_at
  from public.chat_messages
  group by contract_name;

revoke all on public.chat_contracts from anon, authenticated;
grant select on public.chat_contracts to anon, authenticated;
