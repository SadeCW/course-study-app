function cleanText(value) {
  return value.replace(/\s+/g, " ").trim();
}

function getSlideTitle(slide, index) {
  const lines = slide.text
    .split(/\r?\n/)
    .map(cleanText)
    .filter(Boolean);

  if (slide.title?.trim()) return cleanText(slide.title);
  if (lines[0] && lines[0].length <= 90) return lines[0];
  return `Slide ${index + 1}`;
}

function getSlideAnswer(slide, title) {
  const text = cleanText(slide.text);
  if (!text) return "No readable text was found on this slide.";

  const withoutTitle = text.startsWith(title)
    ? cleanText(text.slice(title.length))
    : text;
  return withoutTitle || text;
}

export function createFlashcards(slides) {
  return slides
    .filter((slide) => cleanText(slide.text))
    .map((slide, index) => {
      const title = getSlideTitle(slide, index);
      return {
        question: title.startsWith("Slide ")
          ? `What should you remember from ${title.toLowerCase()}?`
          : `What should you remember about ${title}?`,
        answer: getSlideAnswer(slide, title),
      };
    });
}

function shortAnswer(slide, index) {
  const title = getSlideTitle(slide, index);
  let answer = getSlideAnswer(slide, title);
  const firstSentence = answer.match(/^.*?[.!?](?=\s|$)/);
  if (firstSentence) answer = firstSentence[0];
  return answer.length > 180 ? `${answer.slice(0, 177).trimEnd()}...` : answer;
}

export function createQuiz(slides) {
  const usableSlides = slides.filter((slide) => cleanText(slide.text));
  return usableSlides.map((slide, index) => {
    const title = getSlideTitle(slide, index);
    const answer = shortAnswer(slide, index);
    const distractors = usableSlides
      .filter((candidate, candidateIndex) => candidateIndex !== index)
      .map((candidate, candidateIndex) => shortAnswer(candidate, candidateIndex))
      .filter((candidate) => candidate && candidate !== answer)
      .filter((candidate, candidateIndex, all) => all.indexOf(candidate) === candidateIndex)
      .slice(0, 3);

    return {
      question: `Which statement best matches “${title}”?`,
      answer,
      options: [answer, ...distractors].sort((a, b) => a.localeCompare(b)),
    };
  });
}
