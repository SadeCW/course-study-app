# Studyspace

A small, local-first study app for turning course slides into flashcards and practice questions. Slide text is extracted in your browser and saved in IndexedDB on your device; no account, server, paid API, or secret is required.

## Run locally

1. Install Node.js 18 or newer.
2. Run `npm install`.
3. Run `npm run dev`, then open the local URL Vite prints.
4. Run `npm test` for the study prompt tests, or `npm run build` to create a production build in `dist/`.

## Add slides and study

Create a course, then choose a slide file or drop it onto the upload area. Imported decks can be studied as one flashcard per text-bearing slide or as a short multiple-choice quiz. Courses and extracted slide text remain in this browser on this device. Clearing this site’s browser data removes your library, so keep your original slide files backed up.

## Supported formats

- **PDF** — text-based PDFs. Text is read page by page in the browser.
- **PPTX** — PowerPoint Open XML presentations. Text is read from slide shapes in the browser.
- **Up to 50 MB per file.** Scanned/image-only PDFs and embedded images are not OCR-processed, and older `.ppt` files are not supported.
