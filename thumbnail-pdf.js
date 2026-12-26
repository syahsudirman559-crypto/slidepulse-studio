import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL("./pdf.worker.mjs", import.meta.url).href;

export async function renderPdfThumbnail(file) {
  const loadingTask = pdfjsLib.getDocument({ data: await file.arrayBuffer() });
  try {
    const document = await loadingTask.promise;
    const page = await document.getPage(1);
    const viewport = page.getViewport({ scale: 1 });
    const scale = Math.min(1, 1600 / Math.max(viewport.width, viewport.height));
    const scaledViewport = page.getViewport({ scale });
    const canvas = globalThis.document.createElement("canvas");
    canvas.width = Math.ceil(scaledViewport.width);
    canvas.height = Math.ceil(scaledViewport.height);
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Perangkat tidak dapat membuat canvas untuk thumbnail.");
    await page.render({ canvasContext: context, viewport: scaledViewport }).promise;
    const dataUrl = canvas.toDataURL("image/png");
    canvas.width = 0;
    canvas.height = 0;
    return dataUrl;
  } finally {
    await loadingTask.destroy();
  }
}
