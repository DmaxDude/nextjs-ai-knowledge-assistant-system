# Next.js AI Knowledge Assistant

A lightweight Retrieval-Augmented Generation (RAG) chat app built with Next.js and the OpenAI API.

## Features

- Streaming responses from `gpt-4o-mini`
- Local RAG context retrieval with embeddings + cosine similarity
- Conversation memory (previous user/assistant turns are sent with each request)
- Markdown rendering for assistant messages (including tables, lists, and fenced code blocks)
- Auto-scroll behavior during streaming responses
- Stronger API and client-side error handling (quota, auth, timeout, malformed responses)
- Polished responsive chat UI

## Tech Stack

- Next.js App Router
- React + TypeScript
- OpenAI Node SDK
- Zod request validation
- Tailwind CSS v4
- `react-markdown` + `remark-gfm`

## Project Structure

- `app/chat/page.tsx`: chat UI, streaming client logic, memory payloads, markdown rendering
- `app/api/chat/route.ts`: chat API route, RAG context lookup, streaming model response
- `lib/ai/rag.ts`: embedding-based retrieval with keyword fallback
- `lib/ai/prompt.ts`: system prompt construction
- `lib/ai/errors.ts`: OpenAI error normalization/classification
- `lib/validation/chat.ts`: request schema and history validation

## Getting Started

1. Install dependencies:

```bash
npm install
```

2. Create local environment file:

```bash
cp .env.example .env.local
```

3. Set your API key in `.env.local`:

```env
OPENAI_API_KEY=your_api_key_here
```

4. Start the dev server:

```bash
npm run dev
```

5. Open `http://localhost:3010/chat`

## NPM Scripts

- `npm run dev`: start development server on port `3010`
- `npm run build`: production build
- `npm run start`: start production server
- `npm run lint`: run ESLint

## How Chat Requests Work

1. The UI sends `{ message, history }` to `POST /api/chat`.
2. The server retrieves relevant local context from the knowledge base.
3. A system prompt is built with that context.
4. The model receives:
   - system message (RAG context rules)
   - conversation history (memory)
   - latest user message
5. The response is streamed back to the client and rendered as markdown.

## Troubleshooting

- `429 insufficient_quota`:
  - Your OpenAI project has no remaining quota/credits.
  - Add billing credits, upgrade your plan, or switch to a key with available quota.
- `401 authentication failed`:
  - Check that `OPENAI_API_KEY` is set correctly in `.env.local`.
- Empty or interrupted stream:
  - The UI surfaces a readable error and allows retrying directly in chat.
