import test from "node:test";
import assert from "node:assert/strict";
import { createFlashcards, createQuiz } from "../src/study.js";

test("flashcards use a slide heading as a prompt and keep the slide explanation", () => {
  const cards = createFlashcards([
    { number: 1, text: "Cell theory\nAll living things are made of cells." },
  ]);

  assert.deepEqual(cards, [{
    question: "What should you remember about Cell theory?",
    answer: "All living things are made of cells.",
  }]);
});

test("flashcards skip slides without readable text", () => {
  assert.deepEqual(createFlashcards([{ number: 1, text: "  " }]), []);
});

test("quiz questions include the correct slide statement and other-slide distractors", () => {
  const quiz = createQuiz([
    { number: 1, text: "Cell theory\nAll living things are made of cells." },
    { number: 2, text: "Photosynthesis\nPlants convert light into chemical energy." },
  ]);

  assert.equal(quiz.length, 2);
  assert.equal(quiz[0].answer, "All living things are made of cells.");
  assert.ok(quiz[0].options.includes(quiz[0].answer));
  assert.ok(quiz[0].options.includes("Plants convert light into chemical energy."));
});

test("quiz returns no questions for slides without readable text", () => {
  assert.deepEqual(createQuiz([{ number: 1, text: "" }]), []);
});
