import { extractSlides } from "./parsers.js";
import { storage } from "./storage.js";
import { createFlashcards, createQuiz } from "./study.js";
import "./style.css";

const root = document.querySelector("#app");
const state = {
  courses: [],
  decks: [],
  selectedCourseId: null,
  activeDeckId: null,
  mode: "library",
  cardIndex: 0,
  cardRevealed: false,
  quizIndex: 0,
  quizChoice: null,
  quizChecked: false,
  progress: null,
  error: "",
  notice: "",
};

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function icon(name, size = 20) {
  const paths = {
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 5.5v16M8 7h8M8 11h7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    upload: '<path d="M12 16V4m0 0L7 9m5-5 5 5"/><path d="M20 16.5v2A1.5 1.5 0 0 1 18.5 20h-13A1.5 1.5 0 0 1 4 18.5v-2"/>',
    file: '<path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10z"/><path d="M13 3v7h7"/>',
    cards: '<rect x="4" y="6" width="13" height="15" rx="2"/><path d="M8 3h10a2 2 0 0 1 2 2v12M8 11h5M8 15h5"/>',
    quiz: '<path d="M9.5 9a2.5 2.5 0 1 1 4.1 1.9c-1 .9-1.6 1.2-1.6 2.6"/><path d="M12 17.5v.1"/><circle cx="12" cy="12" r="9"/>',
    arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    spark: '<path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-2-5.8L4 11l6-2.2z"/><path d="m19 14 1 2.5 2.5 1-2.5 1L19 21l-1-2.5-2.5-1 2.5-1z"/>',
    close: '<path d="m18 6-12 12M6 6l12 12"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    trash: '<path d="M3 6h18m-2 0-.9 14H5.9L5 6m4 0V4h6v2m-5 4v6m4-6v6"/>',
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? ""}</svg>`;
}

function selectedCourse() {
  return state.courses.find((course) => course.id === state.selectedCourseId) ?? null;
}

function activeDeck() {
  return state.decks.find((deck) => deck.id === state.activeDeckId) ?? null;
}

function courseDecks(courseId = state.selectedCourseId) {
  return state.decks.filter((deck) => deck.courseId === courseId);
}

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" })
    .format(new Date(value));
}

function renderSidebar() {
  const selected = selectedCourse();
  return `
    <aside class="sidebar">
      <a class="brand" href="#" data-action="home" aria-label="Studyspace home">
        <span class="brand-mark">${icon("book", 21)}</span>
        <span>studyspace</span>
      </a>
      <div class="sidebar-label-row">
        <span class="eyebrow">YOUR LIBRARY</span>
        <button class="icon-button small" data-action="add-course" aria-label="Add course" title="Add course">${icon("plus", 17)}</button>
      </div>
      <nav class="course-list" aria-label="Courses">
        ${state.courses.length
          ? state.courses.map((course) => `
            <button class="course-link ${course.id === state.selectedCourseId ? "selected" : ""}" data-action="select-course" data-id="${escapeHtml(course.id)}">
              <span class="course-dot" style="--course-color:${escapeHtml(course.color || "#7665e8")}"></span>
              <span class="course-link-name">${escapeHtml(course.name)}</span>
              <span class="course-count">${courseDecks(course.id).length}</span>
            </button>`).join("")
          : `<div class="sidebar-empty">Your courses will show up here.</div>`}
      </nav>
      <div class="sidebar-bottom">
        <div class="local-note">${icon("check", 15)}<span>Saved on this device</span></div>
        <button class="sidebar-add" data-action="add-course">${icon("plus", 17)} Add a course</button>
      </div>
    </aside>`;
}

function renderHeader() {
  return `
    <header class="topbar">
      <div class="mobile-brand"><span class="brand-mark">${icon("book", 18)}</span><strong>studyspace</strong></div>
      <div class="breadcrumb"><span>My library</span>${selectedCourse() ? `${icon("chevron", 15)}<strong>${escapeHtml(selectedCourse().name)}</strong>` : ""}</div>
      <div class="topbar-right"><span class="privacy-pill"><span></span> Private &amp; local</span></div>
    </header>`;
}

function renderUpload() {
  const hasCourse = Boolean(selectedCourse());
  if (state.progress) {
    return `
      <div class="upload-box is-uploading" aria-live="polite">
        <span class="upload-icon">${icon("upload", 22)}</span>
        <div class="upload-copy"><strong>Adding your slides...</strong><span>${escapeHtml(state.progress.label)}</span></div>
        <div class="progress-track"><span style="width:${state.progress.value}%"></span></div>
      </div>`;
  }
  return `
    <label class="upload-box ${hasCourse ? "is-ready" : "is-disabled"}" for="slide-file">
      <input id="slide-file" type="file" accept=".pdf,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation" ${hasCourse ? "" : "disabled"}>
      <span class="upload-icon">${icon("upload", 22)}</span>
      <span class="upload-copy"><strong>${hasCourse ? "Drop your slides here or browse files" : "Add a course before uploading slides"}</strong><span>PDF or PPTX · Up to 50 MB · Text-based slides</span></span>
      <span class="browse-button">${hasCourse ? "Choose files" : "Add course first"}</span>
    </label>`;
}

function renderDeck(deck) {
  const course = state.courses.find((item) => item.id === deck.courseId);
  return `
    <article class="deck-row">
      <div class="deck-file-icon">${icon("file", 20)}<span>${escapeHtml(deck.fileType.toUpperCase())}</span></div>
      <button class="deck-main" data-action="open-deck" data-id="${escapeHtml(deck.id)}">
        <strong>${escapeHtml(deck.name)}</strong>
        <span>${escapeHtml(course?.name ?? "Unknown course")} <i>·</i> ${deck.slides.length} slides <i>·</i> Added ${formatDate(deck.createdAt)}</span>
      </button>
      <div class="deck-actions">
        <button class="text-button" data-action="open-deck" data-id="${escapeHtml(deck.id)}">Study ${icon("arrow", 16)}</button>
        <button class="icon-button small delete-button" data-action="delete-deck" data-id="${escapeHtml(deck.id)}" aria-label="Delete ${escapeHtml(deck.name)}" title="Delete deck">${icon("trash", 16)}</button>
      </div>
    </article>`;
}

function renderLibrary() {
  const course = selectedCourse();
  const decks = courseDecks();
  const totalSlides = decks.reduce((total, deck) => total + deck.slides.length, 0);
  return `
    <section class="page-content">
      <div class="welcome-row">
        <div>
          <div class="eyebrow">${course ? "YOUR STUDY SPACE" : "GET STARTED"}</div>
          <h1>${course ? `Ready when you are, ${escapeHtml(course.name)}.` : "A calmer way to study."}</h1>
          <p>${course ? "Add your lecture slides and turn them into a study session." : "Bring your course slides together and make exam prep feel more manageable."}</p>
        </div>
        ${course ? `<div class="welcome-illustration" aria-hidden="true"><div class="orbit orbit-one"></div><div class="orbit orbit-two"></div><div class="book-stack">${icon("book", 36)}</div><span class="sparkle sparkle-a">✦</span><span class="sparkle sparkle-b">✳</span></div>` : ""}
      </div>
      ${state.notice ? `<div class="notice">${icon("check", 17)} ${escapeHtml(state.notice)}<button data-action="dismiss-notice" aria-label="Dismiss">${icon("close", 15)}</button></div>` : ""}
      ${state.error ? `<div class="error-banner" role="alert">${icon("close", 17)}<span>${escapeHtml(state.error)}</span><button data-action="dismiss-error" aria-label="Dismiss">${icon("close", 15)}</button></div>` : ""}
      ${!course ? `
        <div class="empty-card">
          <div class="empty-art"><span class="empty-orbit"></span><span class="empty-paper">${icon("file", 35)}</span><span class="empty-star star-one">✦</span><span class="empty-star star-two">✳</span></div>
          <h2>Start with a course</h2>
          <p>Create a course to keep your slides organized. Your library stays on this device, so your study materials remain private.</p>
          <button class="primary-button" data-action="add-course">${icon("plus", 17)} Create your first course</button>
          <div class="empty-footnote">${icon("check", 14)} No account needed · Nothing uploaded to a server</div>
        </div>` : `
        <div class="stats-row">
          <div class="stat-card"><span class="stat-icon lavender">${icon("file", 18)}</span><div><strong>${decks.length}</strong><span>${decks.length === 1 ? "slide deck" : "slide decks"}</span></div></div>
          <div class="stat-card"><span class="stat-icon peach">${icon("book", 18)}</span><div><strong>${totalSlides}</strong><span>${totalSlides === 1 ? "slide to review" : "slides to review"}</span></div></div>
          <div class="stat-tip"><span>${icon("spark", 18)}</span><p><strong>Small steps add up.</strong><br>Try a few flashcards between classes.</p></div>
        </div>
        <div class="section-heading"><div><h2>Add course slides</h2><p>We’ll extract the text right in your browser.</p></div></div>
        ${renderUpload()}
        <section class="deck-section">
          <div class="section-heading deck-heading"><div><h2>Your materials</h2><p>${decks.length ? `${decks.length} ${decks.length === 1 ? "deck" : "decks"} in ${escapeHtml(course.name)}` : "Your imported slide decks will appear here."}</p></div>${decks.length ? `<span class="deck-section-count">${decks.length}</span>` : ""}</div>
          ${decks.length ? `<div class="deck-list">${decks.sort((a, b) => b.createdAt - a.createdAt).map(renderDeck).join("")}</div>` : `
            <div class="materials-empty"><div class="materials-icon">${icon("file", 23)}</div><div><strong>No slides here just yet</strong><span>Choose a PDF or PPTX above to add your first deck.</span></div></div>`}
        </section>`}
      <footer class="page-footer"><span>Made for focused study</span><span>${icon("check", 14)} Your study data stays on this device</span></footer>
    </section>`;
}

function renderStudy() {
  const deck = activeDeck();
  if (!deck) {
    state.mode = "library";
    return renderLibrary();
  }
  const course = state.courses.find((item) => item.id === deck.courseId);
  const cards = createFlashcards(deck.slides);
  const quiz = createQuiz(deck.slides);

  if (state.mode === "flashcards") {
    const card = cards[state.cardIndex];
    return `
      <section class="page-content study-page">
        <button class="back-link" data-action="back-library">${icon("back", 17)} Back to ${escapeHtml(course?.name ?? "library")}</button>
        <div class="study-heading"><div class="eyebrow">FLASHCARDS · ${escapeHtml(deck.name)}</div><h1>One idea at a time.</h1><p>Think of your answer, then flip the card to check.</p></div>
        ${cards.length ? `
          <div class="study-progress-label"><span>Card ${state.cardIndex + 1} of ${cards.length}</span><span>${Math.round(((state.cardIndex + 1) / cards.length) * 100)}% through</span></div>
          <div class="study-progress"><span style="width:${((state.cardIndex + 1) / cards.length) * 100}%"></span></div>
          <button class="flashcard ${state.cardRevealed ? "revealed" : ""}" data-action="flip-card" aria-label="${state.cardRevealed ? "Show prompt" : "Reveal answer"}">
            <span class="card-side-label">${state.cardRevealed ? "THE KEY IDEA" : "YOUR PROMPT"}</span>
            <span class="card-content">${escapeHtml(state.cardRevealed ? card.answer : card.question)}</span>
            <span class="card-hint">${state.cardRevealed ? "Tap to see the prompt again" : "Tap anywhere to reveal the answer"}</span>
          </button>
          <div class="study-controls">
            <button class="secondary-button" data-action="card-previous" ${state.cardIndex === 0 ? "disabled" : ""}>${icon("back", 17)} Previous</button>
            <span class="study-dots">${cards.map((_, index) => `<i class="${index === state.cardIndex ? "active" : ""}"></i>`).join("")}</span>
            <button class="primary-button" data-action="card-next">${state.cardIndex === cards.length - 1 ? "Finish" : "Next card"} ${icon("arrow", 16)}</button>
          </div>`
          : `<div class="empty-card compact"><h2>No readable slides</h2><p>This deck doesn’t contain extractable text to turn into flashcards.</p><button class="secondary-button" data-action="back-library">Return to library</button></div>`}
      </section>`;
  }

  if (state.mode === "quiz") {
    const question = quiz[state.quizIndex];
    return `
      <section class="page-content study-page">
        <button class="back-link" data-action="back-library">${icon("back", 17)} Back to ${escapeHtml(course?.name ?? "library")}</button>
        <div class="study-heading"><div class="eyebrow">PRACTICE QUIZ · ${escapeHtml(deck.name)}</div><h1>Check what you know.</h1><p>Choose the statement that best fits each slide topic.</p></div>
        ${quiz.length ? `
          <div class="study-progress-label"><span>Question ${state.quizIndex + 1} of ${quiz.length}</span><span>${state.quizIndex + 1} / ${quiz.length}</span></div>
          <div class="study-progress"><span style="width:${((state.quizIndex + 1) / quiz.length) * 100}%"></span></div>
          <div class="quiz-card">
            <div class="question-number">QUESTION ${String(state.quizIndex + 1).padStart(2, "0")}</div>
            <h2>${escapeHtml(question.question)}</h2>
            <div class="answer-options">
              ${question.options.map((option, index) => {
                const isSelected = state.quizChoice === option;
                const isCorrect = option === question.answer;
                const status = state.quizChecked ? (isCorrect ? "correct" : isSelected ? "incorrect" : "") : isSelected ? "selected" : "";
                return `<button class="answer-option ${status}" data-action="choose-answer" data-answer="${escapeHtml(option)}" ${state.quizChecked ? "disabled" : ""}><span class="option-letter">${String.fromCharCode(65 + index)}</span><span>${escapeHtml(option)}</span>${state.quizChecked && isCorrect ? `<i>${icon("check", 17)}</i>` : ""}</button>`;
              }).join("")}
            </div>
            ${state.quizChecked ? `<div class="quiz-feedback ${state.quizChoice === question.answer ? "correct" : "incorrect"}">${state.quizChoice === question.answer ? "That’s right — nice work." : "Not quite. The highlighted answer is supported by this slide."}</div>` : ""}
            <div class="quiz-footer">${quiz.length < 2 ? `<span class="quiz-note">Add more slides for varied answer choices.</span>` : `<span class="quiz-note">Your answers are not saved.</span>`}
              ${state.quizChecked
                ? `<button class="primary-button" data-action="quiz-next">${state.quizIndex === quiz.length - 1 ? "Finish quiz" : "Next question"} ${icon("arrow", 16)}</button>`
                : `<button class="primary-button" data-action="check-answer" ${state.quizChoice === null ? "disabled" : ""}>Check answer ${icon("arrow", 16)}</button>`}
            </div>
          </div>`
          : `<div class="empty-card compact"><h2>No questions available</h2><p>Add text-based slides to make a practice quiz.</p><button class="secondary-button" data-action="back-library">Return to library</button></div>`}
      </section>`;
  }

  return `
    <section class="page-content study-page">
      <button class="back-link" data-action="back-library">${icon("back", 17)} Back to ${escapeHtml(course?.name ?? "library")}</button>
      <div class="study-heading"><div class="eyebrow">STUDY SESSION</div><h1>${escapeHtml(deck.name)}</h1><p>${deck.slides.length} slides · Choose a way to review.</p></div>
      <div class="study-mode-grid">
        <button class="mode-card flashcards-mode" data-action="start-flashcards"><span class="mode-icon">${icon("cards", 23)}</span><span class="mode-title">Flashcards</span><span class="mode-description">Recall the key idea from each slide, one at a time.</span><span class="mode-count">${cards.length} ${cards.length === 1 ? "card" : "cards"} ${icon("arrow", 16)}</span></button>
        <button class="mode-card quiz-mode" data-action="start-quiz"><span class="mode-icon">${icon("quiz", 23)}</span><span class="mode-title">Practice quiz</span><span class="mode-description">Try a few questions to check what’s sticking.</span><span class="mode-count">${quiz.length} ${quiz.length === 1 ? "question" : "questions"} ${icon("arrow", 16)}</span></button>
      </div>
      <div class="study-callout">${icon("spark", 18)}<span><strong>Study tip</strong> Try recalling an answer before you reveal it — that little pause helps it stick.</span></div>
    </section>`;
}

function renderDialog() {
  return `
    <dialog class="course-dialog" id="course-dialog">
      <form method="dialog" class="dialog-close-form"><button class="icon-button" aria-label="Close dialog">${icon("close", 18)}</button></form>
      <div class="dialog-mark">${icon("book", 22)}</div>
      <div class="eyebrow">A FRESH START</div>
      <h2>Create a course</h2>
      <p>Keep the slides for each subject together.</p>
      <form id="course-form" class="course-form">
        <label for="course-name">Course name</label>
        <input id="course-name" name="name" maxlength="60" placeholder="e.g. Introduction to Biology" required autocomplete="off">
        <button class="primary-button" type="submit">Create course ${icon("arrow", 16)}</button>
      </form>
      <span class="dialog-privacy">${icon("check", 14)} Saved only on this device</span>
    </dialog>`;
}

function render() {
  if (!root) return;
  root.innerHTML = `
    <div class="app-shell">
      ${renderSidebar()}
      <main class="main-panel">
        ${renderHeader()}
        ${state.mode === "library" ? renderLibrary() : renderStudy()}
      </main>
    </div>
    ${renderDialog()}`;
}

function showError(message) {
  state.error = message;
  state.progress = null;
  render();
}

async function loadLibrary() {
  try {
    [state.courses, state.decks] = await Promise.all([storage.listCourses(), storage.listDecks()]);
    if (!state.courses.some((course) => course.id === state.selectedCourseId)) {
      state.selectedCourseId = state.courses[0]?.id ?? null;
    }
    render();
  } catch (error) {
    showError(`Your local library could not be opened. ${error.message}`);
  }
}

function openCourseDialog() {
  const dialog = document.querySelector("#course-dialog");
  dialog?.showModal();
  document.querySelector("#course-name")?.focus();
}

function setMode(mode) {
  state.mode = mode;
  state.error = "";
  if (mode === "flashcards") {
    state.cardIndex = 0;
    state.cardRevealed = false;
  }
  if (mode === "quiz") {
    state.quizIndex = 0;
    state.quizChoice = null;
    state.quizChecked = false;
  }
  render();
}

async function importFile(file) {
  if (!selectedCourse()) {
    state.error = "Create or choose a course before adding slides.";
    render();
    return;
  }

  state.error = "";
  state.notice = "";
  state.progress = { value: 0, label: "Getting your file ready" };
  render();

  try {
    const slides = await extractSlides(file, (progress) => {
      state.progress = progress;
      render();
    });
    const readableSlides = slides.filter((slide) => slide.text?.trim());
    if (!readableSlides.length) {
      throw new Error("No selectable text was found. Scanned or image-only slides aren’t supported yet.");
    }

    const deck = {
      id: crypto.randomUUID(),
      courseId: state.selectedCourseId,
      name: file.name.replace(/\.(pdf|pptx)$/i, ""),
      fileName: file.name,
      fileType: file.name.split(".").pop().toLowerCase(),
      createdAt: Date.now(),
      slides: readableSlides,
    };
    await storage.saveDeck(deck);
    state.decks = [...state.decks, deck];
    state.progress = null;
    state.notice = `${deck.name} is ready — ${readableSlides.length} slides added.`;
    render();
  } catch (error) {
    showError(error instanceof Error ? error.message : "The file could not be imported. Please try again.");
  }
}

root?.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  switch (button.dataset.action) {
    case "home":
    case "back-library":
      state.mode = "library";
      state.activeDeckId = null;
      state.error = "";
      render();
      break;
    case "add-course":
      openCourseDialog();
      break;
    case "select-course":
      state.selectedCourseId = button.dataset.id;
      state.activeDeckId = null;
      state.mode = "library";
      state.error = "";
      render();
      break;
    case "open-deck":
      state.activeDeckId = button.dataset.id;
      setMode("deck");
      break;
    case "delete-deck": {
      const deck = state.decks.find((item) => item.id === button.dataset.id);
      if (!deck || !window.confirm(`Delete “${deck.name}” and its extracted slide text from this device?`)) break;
      try {
        await storage.deleteDeck(deck.id);
        state.decks = state.decks.filter((item) => item.id !== deck.id);
        state.notice = "Deck deleted from this device.";
        render();
      } catch (error) {
        showError(error.message);
      }
      break;
    }
    case "dismiss-error":
      state.error = "";
      render();
      break;
    case "dismiss-notice":
      state.notice = "";
      render();
      break;
    case "start-flashcards":
      setMode("flashcards");
      break;
    case "start-quiz":
      setMode("quiz");
      break;
    case "flip-card":
      state.cardRevealed = !state.cardRevealed;
      render();
      break;
    case "card-previous":
      if (state.cardIndex > 0) state.cardIndex -= 1;
      state.cardRevealed = false;
      render();
      break;
    case "card-next": {
      const cards = createFlashcards(activeDeck()?.slides ?? []);
      if (state.cardIndex < cards.length - 1) {
        state.cardIndex += 1;
        state.cardRevealed = false;
      } else {
        state.mode = "deck";
        state.notice = "Flashcard session complete. Nice work!";
      }
      render();
      break;
    }
    case "choose-answer":
      if (!state.quizChecked) state.quizChoice = button.dataset.answer;
      render();
      break;
    case "check-answer":
      if (state.quizChoice !== null) state.quizChecked = true;
      render();
      break;
    case "quiz-next": {
      const quiz = createQuiz(activeDeck()?.slides ?? []);
      if (state.quizIndex < quiz.length - 1) {
        state.quizIndex += 1;
        state.quizChoice = null;
        state.quizChecked = false;
      } else {
        state.mode = "deck";
        state.notice = "Quiz complete. Keep going — you’ve got this!";
      }
      render();
      break;
    }
  }
});

root?.addEventListener("change", (event) => {
  if (event.target.id === "slide-file" && event.target.files?.[0]) {
    importFile(event.target.files[0]);
  }
});

root?.addEventListener("dragover", (event) => {
  if (event.target.closest(".upload-box")) event.preventDefault();
});

root?.addEventListener("drop", (event) => {
  if (!event.target.closest(".upload-box")) return;
  event.preventDefault();
  if (event.dataTransfer?.files?.[0]) importFile(event.dataTransfer.files[0]);
});

root?.addEventListener("submit", async (event) => {
  if (event.target.id !== "course-form") return;
  event.preventDefault();
  const name = new FormData(event.target).get("name")?.toString().trim();
  if (!name) return;
  const colors = ["#7665e8", "#e69270", "#4b9b89", "#d0a03a", "#5f84cc"];
  const course = {
    id: crypto.randomUUID(),
    name,
    color: colors[state.courses.length % colors.length],
    createdAt: Date.now(),
  };

  try {
    await storage.saveCourse(course);
    state.courses = [...state.courses, course];
    state.selectedCourseId = course.id;
    state.notice = `Course “${name}” created. Add your slides when you’re ready.`;
    document.querySelector("#course-dialog")?.close();
    render();
  } catch (error) {
    showError(`The course could not be saved. ${error.message}`);
  }
});

render();
loadLibrary();
