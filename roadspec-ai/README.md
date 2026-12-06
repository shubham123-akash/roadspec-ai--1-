# RoadSpec AI

An AI assistant that answers road-construction questions **only** from authorised project documents, with page-level citations, "latest amendment wins" logic and package-based access control.

## Run it

```bash
cp .env.example .env            # add your GEMINI_API_KEY
docker compose up --build       # app at http://localhost:8080
docker compose exec backend node src/seed.js   # demo users + two packages
```

| User | Password | Access |
| --- | --- | --- |
| admin@roadspec.test | Admin@12345 | everything + admin screens |
| engineer.a@roadspec.test | Engineer@123 | Package A only |
| engineer.b@roadspec.test | Engineer@123 | Package B only |

Local development without Docker: run MongoDB, Redis and ChromaDB (`chroma run`), then in `backend/` run `npm i && npm start` and `npm run worker` (separate terminal), and in `frontend/` run `npm i && npm run dev` (http://localhost:5173).

**First indexing run:** Tesseract.js downloads its English language data on first use, so the worker needs internet access once (only needed for scanned pages).

## Architecture

```
React (Admin · Chat · PDF viewer)
        │  JWT
Express API ── MongoDB (users, packages, documents, chats, feedback)
        │
        ├── Redis + BullMQ ──► Indexing worker
        │                       PDF.js text/tables → Tesseract OCR (scanned pages)
        │                       → page/table-aware chunks → Gemini embeddings → ChromaDB
        └── Chat: embed question → ChromaDB (package + active filter)
                  → amendment expansion/resolution → Gemini → SSE stream + citations
```

## Backend structure

```
backend/src
├── models/        User, Package, Document, Chat, Feedback (one file each) + index.js
├── controllers/   auth, user, package, document, chat, feedback (request logic)
├── routes/        thin: path -> middleware -> controller
├── middleware/    auth (JWT + admin check), upload (multer, PDF only)
├── services/      pure domain logic: extraction, chunking, RAG, amendments, access control
├── utils/         asyncHandler, serializers
├── index.js       API server        worker.js   indexing worker        seed.js   demo data
```

## Where each Assignment 3 requirement lives

| Requirement | Implementation |
| --- | --- |
| PDF upload + metadata | `controllers/documentController.js`, Admin → Documents |
| Background processing | `queue.js`, `worker.js`, `services/indexer.js` (retries, progress, status) |
| Text extraction | `services/pdfExtract.js` (PDF.js) |
| Scanned PDFs | pages with < `OCR_MIN_CHARS` of text are rendered and OCR'd (Tesseract) |
| Tables | `services/layout.js` detects tables from geometry → markdown; `chunking.js` keeps them whole / header-repeated |
| Document replacement | upload with "Replaces existing document": new version indexed first, then old vectors deleted and old version marked superseded; amendment links are moved to the new version |
| Page-level citations | each chunk belongs to exactly one page; `[S#]` tags → clickable chips → viewer opens at that page with the passage highlighted |
| No guessing | distance threshold (`NOT_FOUND_DISTANCE`) + `INSUFFICIENT_CONTEXT` refusal in the prompt; closest passages are shown |
| Latest amendment wins | documents declare what they amend; `services/rag.js` pulls in relevant amending circulars, `services/amendments.js` flags superseded passages, and the prompt tells the model to use the amendment |
| Access control | `services/accessControl.js` builds the ChromaDB filter, so restricted text is never retrieved. The PDF file endpoint enforces the same rule |
| Conversational chat | history stored per chat; follow-ups are rewritten into standalone questions |
| Streaming | SSE on `POST /api/chats/stream` |
| Feedback | 👍/👎 + comment, reviewed in Admin → Feedback |
| Evaluation | `backend/eval/` – Recall@5, citation accuracy, refusal accuracy |
| Automated tests | `backend/tests/` – chunking, access control, amendments, table layout |

## Tests and evaluation

```bash
cd backend
npm test                          # 16 unit tests, no services needed
node eval/buildTemplate.js        # writes 25 empty question slots (already generated)
# fill in eval/questions.json from the supplied PDFs (question, expectedDoc, expectedPage)
npm run eval                      # needs the stack running and the 25 PDFs indexed
```

The question mix is 10 factual, 4 amendment, 3 table, 3 scanned, 3 unanswerable, 2 restricted. Use the eval output to tune `NOT_FOUND_DISTANCE`: lower it if the bot answers things it shouldn't, raise it if it refuses valid questions.

## Demo script (matches the panel's scenarios)

1. **Normal question** as Engineer A: "What is the testing frequency for GSB?" → answer with citation chips.
2. **Amended clause**: ask about a clause changed by a circular → circular cited, original shown as superseded.
3. **Access control**: log in as an engineer without the package that holds the meeting minutes → ask about it → refusal, no leaked text.
4. **Unanswerable**: ask something not in the PDFs → "I won't guess" + closest passages.
5. **Replacement**: upload a new version of a document → ask again → new content only.
6. Also show a scanned page (Admin shows the OCR page count) and a table question.

## Known limitations

- Table detection needs 3+ columns and consistent spacing; tables inside OCR'd pages come back as plain text. Tables that continue across pages are chunked per page.
- Highlighting in the viewer is word-overlap based, not exact character offsets.
- Amendments are linked by the admin ("This document amends…"), not auto-detected from the circular's text.
- The code was written without being run against live Gemini/Chroma/Mongo; the pure logic is unit-tested, but expect to tune thresholds and chunk sizes against the real PDFs.
