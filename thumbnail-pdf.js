import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL("./pdf.worker.mjs", import.meta.url).href;

export async function renderPdfPages(file) {
  const loadingTask = pdfjsLib.getDocument({ data: await file.arrayBuffer() });
  try {
    const document = await loadingTask.promise;
    const pages = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      const scale = Math.min(1, 1600 / Math.max(viewport.width, viewport.height));
      const scaledViewport = page.getViewport({ scale });
      const canvas = globalThis.document.createElement("canvas");
      canvas.width = Math.ceil(scaledViewport.width);
      canvas.height = Math.ceil(scaledViewport.height);
      const context = canvas.getContext("2d", { alpha: false });
      if (!context) throw new Error("Perangkat tidak dapat membuat canvas untuk halaman PDF.");
      await page.render({ canvasContext: context, viewport: scaledViewport }).promise;
      pages.push(canvas.toDataURL("image/png"));
      canvas.width = 0;
      canvas.height = 0;
    }
    return pages;
  } finally {
    await loadingTask.destroy();
  }
}

export async function renderPdfThumbnail(file) {
  return (await renderPdfPages(file))[0];
}
