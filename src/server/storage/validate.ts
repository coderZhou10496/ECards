const IMAGE_SIGNATURES = [
  {
    mime: "image/jpeg",
    ext: "jpg",
    test: (b: Buffer) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  {
    mime: "image/png",
    ext: "png",
    test: (b: Buffer) =>
      b[0] === 0x89 &&
      b[1] === 0x50 &&
      b[2] === 0x4e &&
      b[3] === 0x47 &&
      b[4] === 0x0d &&
      b[5] === 0x0a,
  },
  {
    mime: "image/webp",
    ext: "webp",
    test: (b: Buffer) =>
      b.length > 12 &&
      b.toString("ascii", 0, 4) === "RIFF" &&
      b.toString("ascii", 8, 12) === "WEBP",
  },
] as const;

const AUDIO_SIGNATURES = [
  {
    mime: "audio/mpeg",
    ext: "mp3",
    test: (b: Buffer) =>
      b.toString("ascii", 0, 3) === "ID3" ||
      (b[0] === 0xff && ((b[1] ?? 0) & 0xe0) === 0xe0 && ((b[1] ?? 0) & 0x06) !== 0),
  },
  {
    mime: "audio/mp4",
    ext: "m4a",
    test: (b: Buffer) => b.length > 12 && b.toString("ascii", 4, 8) === "ftyp",
  },
  {
    mime: "audio/aac",
    ext: "aac",
    test: (b: Buffer) => b[0] === 0xff && (b[1] === 0xf1 || b[1] === 0xf9),
  },
] as const;

export type SniffedFile = {
  kind: "IMAGE" | "AUDIO";
  mimeType: string;
  extension: string;
};

/**
 * 通过文件头判断真实类型。
 * 不能只信浏览器传来的 Content-Type —— 它可以被随意伪造。
 */
export function sniffFileType(buffer: Buffer): SniffedFile | null {
  if (buffer.length < 12) return null;

  for (const signature of IMAGE_SIGNATURES) {
    if (signature.test(buffer)) {
      return { kind: "IMAGE", mimeType: signature.mime, extension: signature.ext };
    }
  }

  for (const signature of AUDIO_SIGNATURES) {
    if (signature.test(buffer)) {
      return { kind: "AUDIO", mimeType: signature.mime, extension: signature.ext };
    }
  }

  return null;
}
