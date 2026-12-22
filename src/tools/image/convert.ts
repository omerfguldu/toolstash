/**
 * Reads and writes images with the browser's own codecs. It runs on the main thread because
 * SVG can only be decoded there; decoding and encoding are asynchronous, so typing and
 * scrolling carry on.
 */
import { fitWidth, MIME, type Format } from "./engine/queue";

/** An SVG without a size of its own is drawn this wide */
const FALLBACK = 512;

export async function readImage(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return {
    image,
    width: image.naturalWidth || FALLBACK,
    height: image.naturalHeight || FALLBACK,
  };
}

interface Options {
  format: Format;
  /** 0 to 1, ignored by PNG */
  quality: number;
  maxWidth: number;
  onStage: (percent: number) => void;
}

export class ConvertError extends Error {
  problem: "read" | "make";
  constructor(problem: "read" | "make") {
    super(problem);
    this.problem = problem;
  }
}

export async function convertImage(url: string, options: Options) {
  const source = await readImage(url).catch(() => {
    throw new ConvertError("read");
  });
  options.onStage(40);

  const size = fitWidth(source.width, source.height, options.maxWidth);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const pen = canvas.getContext("2d");
  if (!pen) throw new ConvertError("make");
  // JPEG has no transparency: clear areas would come out black
  if (options.format === "jpeg") {
    pen.fillStyle = "#ffffff";
    pen.fillRect(0, 0, size.width, size.height);
  }
  pen.imageSmoothingQuality = "high";
  pen.drawImage(source.image, 0, 0, size.width, size.height);
  options.onStage(70);

  const type = MIME[options.format];
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, type, options.quality));
  // A browser that cannot write a format quietly hands back PNG
  if (!blob || blob.type !== type) throw new ConvertError("make");
  return { blob, width: source.width, height: source.height };
}
