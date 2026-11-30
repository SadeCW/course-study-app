import JSZip from "jszip";
import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const MAX_FILE_SIZE = 50 * 1024 * 1024;

function reportProgress(onProgress, value, label) {
  onProgress?.({ value, label });
}

function parsePptxSlide(xml, slideNumber) {
  const document = new DOMParser().parseFromString(xml, "application/xml");
  if (document.querySelector("parsererror")) {
    throw new Error(`Slide ${slideNumber} could not be read. The PowerPoint file may be damaged.`);
  }

  const text = Array.from(document.getElementsByTagName("a:t"))
    .map((node) => node.textContent?.trim())
    .filter(Boolean)
    .join("\n");
  return { number: slideNumber, text };
}

export async function extractPdfSlides(file, onProgress) {
  const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
  const pdf = await task.promise;
  const slides = [];

  try {
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      reportProgress(
        onProgress,
        Math.round(((pageNumber - 1) / pdf.numPages) * 100),
        `Reading page ${pageNumber} of ${pdf.numPages}`,
      );
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      let text = "";
      let previousY = null;
      for (const item of content.items) {
        if (!("str" in item) || !item.str) continue;
        const y = item.transform?.[5];
        const startsNewLine = Number.isFinite(y) && previousY !== null && Math.abs(y - previousY) > 2;
        if (text) text += startsNewLine ? "\n" : " ";
        text += item.str;
        if (item.hasEOL) text += "\n";
        if (Number.isFinite(y)) previousY = y;
      }
      text = text.replace(/[ \t]+/g, " ").replace(/[ \t]*\n[ \t]*/g, "\n").trim();
      slides.push({ number: pageNumber, text });
      page.cleanup();
    }
  } finally {
    await pdf.destroy();
  }

  return slides;
}

export async function extractPptxSlides(file, onProgress) {
  const zip = await JSZip.loadAsync(file);
  const slideFiles = Object.keys(zip.files)
    .map((path) => {
      const match = path.match(/^ppt\/slides\/slide(\d+)\.xml$/);
      return match ? { path, number: Number(match[1]) } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.number - b.number);

  if (!slideFiles.length) {
    throw new Error("No slides were found in this PowerPoint file.");
  }

  const slides = [];
  for (let index = 0; index < slideFiles.length; index += 1) {
    const fileEntry = slideFiles[index];
    reportProgress(
      onProgress,
      Math.round((index / slideFiles.length) * 100),
      `Reading slide ${index + 1} of ${slideFiles.length}`,
    );
    const xml = await zip.file(fileEntry.path).async("string");
    slides.push(parsePptxSlide(xml, fileEntry.number));
  }
  return slides;
}

export async function extractSlides(file, onProgress = () => {}) {
  if (!file) throw new Error("Choose a PDF or PowerPoint file to continue.");
  if (file.size > MAX_FILE_SIZE) {
    throw new Error("This file is larger than 50 MB. Try a smaller deck.");
  }

  const extension = file.name.split(".").pop()?.toLowerCase();
  if (extension === "pdf") return extractPdfSlides(file, onProgress);
  if (extension === "pptx") return extractPptxSlides(file, onProgress);
  throw new Error("This file type is not supported yet. Choose a PDF or PPTX file.");
}
