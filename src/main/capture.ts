import { desktopCapturer, screen } from "electron";

export interface DisplayInfo {
  id: number;
  label: string;
  primary: boolean;
}

const CAPTURE_WIDTH = 1024; // downscaled before analysis to keep API costs low

export function listDisplays(): DisplayInfo[] {
  const primaryId = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().map((d, i) => ({
    id: d.id,
    label: `${d.label || `Display ${i + 1}`} · ${d.size.width}x${d.size.height}${d.id === primaryId ? " (primary)" : ""}`,
    primary: d.id === primaryId,
  }));
}

export async function captureDisplayJpeg(displayId: number | null): Promise<string> {
  const displays = screen.getAllDisplays();
  const display = displays.find((d) => d.id === displayId) ?? screen.getPrimaryDisplay();

  const scale = CAPTURE_WIDTH / display.size.width;
  const sources = await desktopCapturer.getSources({
    types: ["screen"],
    thumbnailSize: {
      width: CAPTURE_WIDTH,
      height: Math.max(1, Math.round(display.size.height * scale)),
    },
  });

  const source = sources.find((s) => s.display_id === String(display.id)) ?? sources[0];
  if (!source || source.thumbnail.isEmpty()) {
    throw new Error(
      "Could not capture the screen. Fullscreen-exclusive games may block capture — try borderless windowed mode.",
    );
  }
  return source.thumbnail.toJPEG(70).toString("base64");
}
