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
- **Small screens:** on phones, a Document / Assistant switcher shows one pane at a time.

Answers are AI-generated. Check them against the contract.

## Run it locally

1. Download or clone this repository.
2. Open `index.html` in a web browser (double-click it).
3. Upload a PDF contract and wait for "Indexing contract…" to finish.
4. Type a question and press **Enter** or **Send**. Shift+Enter adds a new line.

That's all, nothing to install.

## Connecting to your webhooks

The app uses two webhooks. Their URLs are constants at the top of `app.js`. Both receive `multipart/form-data` POST requests.

| Constant | When it's called | Field | Content |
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

## Files

| File | Purpose |
|------|---------|
| `index.html` | page structure |
| `styles.css` | design tokens (colors, type, spacing, radius), components and responsive layout |
| `app.js` | PDF upload, preview, ingestion, webhook chat and pane switching |
