import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

/**
 * The picture shown when a link to the app is shared (WhatsApp, Facebook,
 * LinkedIn, X, Slack...): the BienSync logo and tagline on a light card.
 * Next.js adds the og:image tags for every page; it is built once at build time.
 */
export const alt = "BienSync: patients, appointments and finances for your clinic";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// public/assets/logo.png is 2400×1198 with wide margins; the drawing itself sits in this box
const LOGO = { width: 2400, height: 1198, left: 360, top: 408, right: 2080, bottom: 742 };
const SHOWN_WIDTH = 900;

export default async function OpengraphImage() {
  const logo = await readFile(join(process.cwd(), "public/assets/logo.png"));
  const src = `data:image/png;base64,${logo.toString("base64")}`;

  // Crop the margins away: scale the whole picture, then shift it inside a clipped box
  const scale = SHOWN_WIDTH / (LOGO.right - LOGO.left);
  const box = { width: SHOWN_WIDTH, height: Math.round((LOGO.bottom - LOGO.top) * scale) };

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #ffffff 0%, #f1f5f8 55%, #e3ebfd 100%)",
        }}
      >
        <div style={{ display: "flex", position: "relative", overflow: "hidden", width: box.width, height: box.height }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain <img> only */}
          <img
            src={src}
            alt=""
            width={Math.round(LOGO.width * scale)}
            height={Math.round(LOGO.height * scale)}
            style={{ position: "absolute", left: -Math.round(LOGO.left * scale), top: -Math.round(LOGO.top * scale) }}
          />
        </div>
        <div style={{ display: "flex", marginTop: 48, fontSize: 38, color: "#475569", letterSpacing: -0.5 }}>
          Patients, appointments and finances for your clinic.
        </div>
      </div>
    ),
    size
  );
}
