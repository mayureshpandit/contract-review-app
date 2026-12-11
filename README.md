# Contract Review

A simple web app for asking questions about a contract. Upload a PDF, read it, and ask questions about it side by side.

Built with plain HTML, CSS and JavaScript: no frameworks, no npm, no build step.

## Key features

- **Document workspace:** the contract takes most of the screen, with its file name, size and indexing status above it. It displays in your browser's built-in PDF viewer, which provides the toolbar and any page thumbnails.
- **PDF upload:** drag and drop a PDF, or browse for one.
- **Indexing on upload:** the PDF is sent once to an n8n ingestion webhook. Chat unlocks when indexing succeeds. If it fails, use **Try again** or choose another PDF.
- **Assistant:** each question is sent to a separate n8n chat webhook, which returns:
  - an **answer** based only on the contract,
  - the **sources** (the clauses or pages the webhook cites), shown as expandable rows,
  - short **model reasoning**, collapsed by default.
- **Retry:** if a question fails, **Retry** sends the same question again.
- **Suggested questions:** one-click prompts such as "Summarize key terms".
- **Chat history:** every answered question is saved to Supabase. The clock button in the navbar lists past chats by contract, showing each contract's question count and when its last message was sent, newest first. Select one to reread the whole conversation, including sources and reasoning. Upload a contract with the same file name and its earlier conversation appears in the chat again, even after a reload.
- **Feedback:** the speech-bubble button opens a short form: a 1–5 rating and a comment, plus an optional name and email. Entries are saved to Supabase.
- **Small screens:** on phones, a Document / Assistant switcher shows one pane at a time.

Answers are AI-generated. Check them against the contract.

## Run it locally

1. Download or clone this repository.
2. Copy `config.example.js` to `config.js` and fill in your Supabase URL, Supabase anon key and both n8n webhook URLs (see [Connecting to Supabase](#connecting-to-supabase) and [Connecting to your webhooks](#connecting-to-your-webhooks)).
3. Open `index.html` in a web browser (double-click it).
4. Upload a PDF contract and wait for "Indexing contract…" to finish.
5. Type a question and press **Enter** or **Send**. Shift+Enter adds a new line.

Nothing to install. Without `config.js`, uploads and questions fail, chat history shows an error, and feedback can't be sent.

## Connecting to your webhooks

The app uses two webhooks. Their URLs are set in `config.js`. Both receive `multipart/form-data` POST requests.

| Setting | When it's called | Field | Content |
|----------|------------------|-------|---------|
| `INGEST_WEBHOOK_URL` | once, right after each upload | `data` | the PDF (binary) |
| `CHAT_WEBHOOK_URL` | once per question | `message` | the user's question |

**Ingestion webhook:** any 2xx status counts as success, and the response body is ignored. Set the n8n Webhook node to respond when the last node finishes, not immediately, so chat doesn't unlock before indexing is done.

**Chat webhook:** it must reply with JSON in this shape:

```json
{
  "response": "string",
  "citation": ["string"],
  "reasoning": "string"
}
```

Notes:
- One contract is loaded at a time. The backend is expected to clear and rewrite a single shared vector store on every upload, so there is no session or document ID. Anyone using the same backend shares the same loaded contract.
- n8n's `/webhook-test/` URLs only work while the workflow is listening for a test run. Use the `/webhook/` production URLs once the workflow is active.
- If the browser blocks the request when opening `index.html` from disk, allow the origin in both n8n webhooks' CORS settings, or serve the folder with a local web server.

## Connecting to Supabase

Supabase stores feedback and chat history. The app talks to Supabase's REST API directly with `fetch`; there is no client library to install.

**1. Create the database objects.** In a new Supabase project, open the SQL editor and run [`supabase/schema.sql`](supabase/schema.sql). It creates:

| Object | Purpose | Public key can… |
|--------|---------|-----------------|
| `feedback` | rating (1–5), feedback, name, email, created_at | insert only |
| `chat_messages` | contract_name, question, response, citation (text array), reasoning, created_at | insert and read |
| `chat_contracts` (view) | one row per contract: question count and last message time | read |

Row-level security is on for both tables. Nobody using the public key can update or delete rows, or read feedback. Read your feedback in the Supabase dashboard. The database also checks the rating range, required text, email format and length limits, so it rejects bad input even if the browser's checks are bypassed.

**2. Add your keys.** In the dashboard, go to **Project Settings → API Keys** and copy the project URL and the `anon` key (a `sb_publishable_…` key also works). Put them in `config.js`:

```js
SUPABASE_URL: "https://your-project-ref.supabase.co",
SUPABASE_ANON_KEY: "your-anon-key",
```

- **Never use a secret or service-role key.** Anything in `config.js` is visible to every visitor. The anon key is designed to be public, with row-level security as the protection, and the app refuses to use a service-role or `sb_secret_…` key.
- `config.js` and `.env` are listed in `.gitignore`, so they aren't committed. `.env` is only a reference copy: the app doesn't read it, because a page opened from disk can't read files. When you deploy (Netlify, Vercel and so on), upload a `config.js` alongside the other files.

**How chats are saved**
- The contract name is the uploaded file's name without its extension, for example `Aurelios System NDA 1.pdf` becomes `Aurelios System NDA 1`. If there is no name, it's saved as "Untitled contract". History is grouped by this name, so two different files with the same name share a history.
- A row is saved after each answer appears. If saving fails, the chat carries on normally and the error is only written to the browser console.
- History shows the latest 200 questions per contract, and the list shows up to 100 contracts.

## Files

| File | Purpose |
|------|---------|
| `index.html` | page structure |
| `styles.css` | design tokens (colors, type, spacing, radius), components and responsive layout |
| `app.js` | PDF upload, preview, ingestion, webhook chat, saving chat turns and pane switching |
| `supabase.js` | small Supabase REST client: inserts, reads and chat history queries |
| `history.js` | Chat history drawer: contract list and saved conversations |
| `feedback.js` | Feedback drawer: validation, sending, success and error states |
| `config.js` | your URLs and keys (not committed) |
| `config.example.js` | template for `config.js`, with placeholder values |
| `supabase/schema.sql` | tables, view, grants and row-level security policies |
