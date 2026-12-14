import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { BRAND, MARK_PATH, MARK_VIEWBOX, SITE_URL } from "./brand";

/** Share images (Open Graph and X/Twitter cards) are 1200×630, the size every network crops to. */
export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = "image/png";

let fontsPromise: Promise<{ name: string; data: Buffer; weight: 500 | 800 | 900; style: "normal" }[]> | null = null;
function fonts() {
  fontsPromise ??= Promise.all(
    (
      [
        ["Nunito", "nunito-latin-900-normal.woff", 900],
        ["Nunito", "nunito-latin-800-normal.woff", 800],
        ["Inter", "inter-latin-500-normal.woff", 500],
      ] as const
    ).map(async ([name, file, weight]) => ({
      name,
      data: await readFile(join(process.cwd(), "assets/og", file)),
      weight,
      style: "normal" as const,
    })),
  );
  return fontsPromise;
}

type LoadedImage = { src: string; width: number; height: number };

/**
 * Fetches a featured image (a /uploads path or a Blob URL) and re-encodes it as JPEG, since the
 * card renderer can't read WebP or AVIF. Returns null on any failure so the card still renders.
 */
export async function loadImage(src: string | null | undefined): Promise<LoadedImage | null> {
  if (!src) return null;
  try {
    const { data, info } = await sharp(await readSource(src))
      .rotate()
      .resize(900, 900, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 85 })
      .toBuffer({ resolveWithObject: true });
    return { src: `data:image/jpeg;base64,${data.toString("base64")}`, width: info.width, height: info.height };
  } catch {
    return null;
  }
}

/** Site-relative paths are read from public/ when available (at build time); otherwise fetched. */
async function readSource(src: string): Promise<Buffer> {
  if (src.startsWith("/") && !src.startsWith("//")) {
    try {
      return await readFile(join(process.cwd(), "public", decodeURIComponent(src.split("?")[0])));
    } catch {
      // Not on disk (a serverless function): fetch it from the site instead.
    }
  }
  const res = await fetch(new URL(src, SITE_URL + "/"), { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

function Mark({ height, color }: { height: number; color: string }) {
  const width = (height * MARK_VIEWBOX.width) / MARK_VIEWBOX.height;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${MARK_VIEWBOX.width} ${MARK_VIEWBOX.height}`}>
      <path d={MARK_PATH} fill={color} />
    </svg>
  );
}

function Wordmark() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <Mark height={52} color={BRAND.leaf500} />
      <div style={{ fontFamily: "Nunito", fontWeight: 900, fontSize: 34, color: BRAND.leaf700, letterSpacing: -0.5 }}>
        {BRAND.name}
      </div>
    </div>
  );
}

const host = SITE_URL.replace(/^https?:\/\/(www\.)?/, "");

function titleSize(title: string) {
  const n = title.length;
  if (n <= 32) return 64;
  if (n <= 52) return 54;
  if (n <= 75) return 46;
  return 40;
}

/** The right-hand picture: the featured image on a white card over a tilted leaf backdrop, like the homepage hero. */
function Picture({ image }: { image: LoadedImage | null }) {
  const ratio = image ? image.width / image.height : 1;
  const landscape = !!image && ratio > 1.15 && image.width >= 600;
  // Landscape photos and designed thumbnails get a wide card shaped to the image; everything else a tall one.
  const W = landscape ? 540 : 440;
  const H = landscape ? Math.round(Math.min(502, Math.max(300, W / ratio))) : 502;
  // Photos fill the card; product shots on white (small, or a very different shape) are shown whole.
  const cover = !!image && image.width >= 600 && image.height >= 360 && Math.abs(Math.log(ratio / (W / H))) < 0.45;
  return (
    <div style={{ display: "flex", position: "relative", width: W, height: H }}>
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: W,
          height: H,
          borderRadius: 40,
          background: BRAND.leaf200,
          transform: "translate(16px, 10px) rotate(4deg)",
        }}
      />
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: W,
          height: H,
          borderRadius: 36,
          overflow: "hidden",
          background: image ? "#ffffff" : BRAND.leaf600,
          boxShadow: "0 18px 40px rgba(31,42,26,0.18)",
        }}
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- rendered to PNG by next/og, not the browser
          <img
            src={image.src}
            alt=""
            width={cover ? W : W - 60}
            height={cover ? H : H - 60}
            style={{ objectFit: cover ? "cover" : "contain" }}
          />
        ) : (
          <Mark height={300} color="#ffffff" />
        )}
      </div>
    </div>
  );
}

export async function renderShareCard({
  title,
  kicker,
  subtitle,
  image,
}: {
  title: string;
  /** Small uppercase label above the title, e.g. the post's category. */
  kicker?: string | null;
  subtitle?: string | null;
  image?: LoadedImage | null;
}) {
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          width: "100%",
          height: "100%",
          background: `linear-gradient(135deg, ${BRAND.cream} 0%, ${BRAND.leaf50} 100%)`,
          padding: "56px 64px",
          gap: 56,
          alignItems: "center",
          fontFamily: "Inter",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", flex: 1, height: "100%", justifyContent: "space-between" }}>
          <Wordmark />
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            {kicker ? (
              <div style={{ display: "flex" }}>
                <div
                  style={{
                    display: "flex",
                    fontSize: 20,
                    fontWeight: 500,
                    letterSpacing: 2,
                    textTransform: "uppercase",
                    color: BRAND.leaf800,
                    background: "#ffffff",
                    border: `2px solid ${BRAND.leaf200}`,
                    borderRadius: 999,
                    padding: "6px 18px",
                  }}
                >
                  {kicker}
                </div>
              </div>
            ) : null}
            <div
              style={{
                display: "flex",
                fontFamily: "Nunito",
                fontWeight: 800,
                fontSize: titleSize(title),
                lineHeight: 1.08,
                letterSpacing: -1,
                color: BRAND.ink,
              }}
            >
              {title}
            </div>
            {subtitle ? (
              <div style={{ display: "flex", fontSize: 26, lineHeight: 1.4, color: "rgba(31,42,26,0.72)" }}>{subtitle}</div>
            ) : null}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 22, color: BRAND.leaf700 }}>
            <div style={{ display: "flex", width: 36, height: 4, borderRadius: 2, background: BRAND.citrus }} />
            {host}
          </div>
        </div>
        <Picture image={image ?? null} />
      </div>
    ),
    { ...OG_SIZE, fonts: await fonts() },
  );
}

/** Trims text to fit a card line budget without cutting a word in half. */
export function clip(text: string | null | undefined, max: number) {
  const t = (text ?? "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  return t.slice(0, max).replace(/\s+\S*$/, "") + "…";
}
