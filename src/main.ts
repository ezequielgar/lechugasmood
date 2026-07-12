import { app, BrowserWindow, ipcMain, screen, session, shell } from "electron";
import path from "node:path";
import started from "electron-squirrel-startup";
import { AppConfig, loadConfig, saveConfig } from "./main/config";
import { captureDisplayJpeg, listDisplays } from "./main/capture";
import { analyzeScene, validateAnthropicKey } from "./main/vision";
import { AmbientVideo, searchAmbientVideo, validateYoutubeKey } from "./main/youtube";
import { Scheduler } from "./main/scheduler";

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (started) {
  app.quit();
}

// The player window must autoplay YouTube embeds without a user gesture.
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");

// Only one instance — a second launch just focuses the existing overlay.
if (!app.requestSingleInstanceLock()) {
  app.quit();
}
app.on("second-instance", () => {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    if (overlayWindow.isMinimized()) {
      overlayWindow.restore();
    }
    overlayWindow.focus();
  }
});

let config: AppConfig;
let overlayWindow: BrowserWindow | null = null;
let playerWindow: BrowserWindow | null = null;

let paused = false;
let pipelineBusy = false;
let lastMood: string | null = null;
let currentVideo: AmbientVideo | null = null;
// Videos already resolved this session — never re-search YouTube for a known mood.
const moodVideoCache = new Map<string, AmbientVideo>();

const scheduler = new Scheduler(() => void runPipeline("timer"));

type RendererPage = "overlay.html" | "player.html";

function loadPage(win: BrowserWindow, page: RendererPage): void {
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    win.loadURL(`${MAIN_WINDOW_VITE_DEV_SERVER_URL}/${page}`);
  } else {
    win.loadFile(path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/${page}`));
  }
}

function appIcon(): string {
  // In dev the repo tree is available; in the packaged app only the Vite
  // output ships, so use the logo that Vite copies from public/.
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    return path.join(app.getAppPath(), "assets", "icon.png");
  }
  return path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/lechugas.png`);
}

function createOverlayWindow(): void {
  overlayWindow = new BrowserWindow({
    width: 380,
    height: 660,
    frame: false,
    resizable: false,
    alwaysOnTop: true,
    backgroundColor: "#111418",
    icon: appIcon(),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
    },
  });
  overlayWindow.setAlwaysOnTop(true, "screen-saver");
  overlayWindow.on("closed", () => {
    overlayWindow = null;
    app.quit();
  });
  loadPage(overlayWindow, "overlay.html");
}

function resolveTargetDisplay(): Electron.Display {
  const displays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  return (
    displays.find((d) => d.id === config.targetDisplayId) ??
    displays.find((d) => d.id !== primary.id) ??
    primary
  );
}

function ensurePlayerWindow(): BrowserWindow {
  if (playerWindow && !playerWindow.isDestroyed()) {
    return playerWindow;
  }
  const display = resolveTargetDisplay();
  playerWindow = new BrowserWindow({
    x: display.bounds.x,
    y: display.bounds.y,
    width: display.bounds.width,
    height: display.bounds.height,
    frame: false,
    skipTaskbar: true,
    backgroundColor: "#000000",
    icon: appIcon(),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      // This window renders remote content (YouTube embed) — keep it isolated.
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  playerWindow.setFullScreen(true);
  playerWindow.on("closed", () => {
    playerWindow = null;
  });
  loadPage(playerWindow, "player.html");
  return playerWindow;
}

function sendToPlayer(channel: string, payload: unknown): void {
  const win = ensurePlayerWindow();
  if (win.webContents.isLoading()) {
    win.webContents.once("did-finish-load", () => win.webContents.send(channel, payload));
  } else {
    win.webContents.send(channel, payload);
  }
}

type PipelineState = "idle" | "capturing" | "analyzing" | "searching" | "error";

function pushStatus(state: PipelineState, message?: string): void {
  if (!overlayWindow || overlayWindow.isDestroyed()) {
    return;
  }
  overlayWindow.webContents.send("status", {
    state,
    mood: lastMood,
    videoTitle: currentVideo?.title ?? null,
    nextCaptureAt: scheduler.nextRunAt,
    paused,
    message: message ?? null,
  });
}

async function runPipeline(trigger: "timer" | "manual"): Promise<void> {
  if (pipelineBusy) {
    return;
  }
  if (paused && trigger === "timer") {
    return;
  }
  if (!config.anthropicApiKey || !config.youtubeApiKey) {
    pushStatus("idle", "API keys missing — open Settings to add them.");
    return;
  }

  pipelineBusy = true;
  try {
    pushStatus("capturing");
    const jpeg = await captureDisplayJpeg(config.sourceDisplayId);

    pushStatus("analyzing");
    const analysis = await analyzeScene(config.anthropicApiKey, jpeg, lastMood);

    if (analysis.same_as_previous && currentVideo) {
      pushStatus("idle", `Ambience unchanged — keeping "${currentVideo.title}".`);
      return;
    }

    lastMood = analysis.mood;
    const cacheKey = analysis.mood.toLowerCase();
    let video = moodVideoCache.get(cacheKey) ?? null;
    if (!video) {
      pushStatus("searching");
      video = await searchAmbientVideo(config.youtubeApiKey, analysis.youtube_query);
      if (video) {
        moodVideoCache.set(cacheKey, video);
      }
    }
    if (!video) {
      pushStatus("idle", `No ambient video found for "${analysis.youtube_query}".`);
      return;
    }

    currentVideo = video;
    sendToPlayer("play-video", {
      videoId: video.videoId,
      title: video.title,
      muted: config.muted,
    });
    pushStatus("idle", `Detected "${analysis.mood}" → now playing: ${video.title}`);
  } catch (error) {
    pushStatus("error", (error as Error).message);
  } finally {
    pipelineBusy = false;
  }
}

function registerIpc(): void {
  ipcMain.handle("displays:list", () => listDisplays());

  // Raw keys never leave the main process — the overlay only learns whether they exist.
  ipcMain.handle("config:get", () => ({
    hasAnthropicKey: Boolean(config.anthropicApiKey),
    hasYoutubeKey: Boolean(config.youtubeApiKey),
    intervalMinutes: config.intervalMinutes,
    sourceDisplayId: config.sourceDisplayId,
    targetDisplayId: config.targetDisplayId,
    muted: config.muted,
    paused,
  }));

  ipcMain.handle(
    "keys:save",
    async (_event, keys: { anthropicApiKey?: string; youtubeApiKey?: string }) => {
      const errors: { anthropic: string | null; youtube: string | null } = {
        anthropic: null,
        youtube: null,
      };
      if (keys.anthropicApiKey) {
        const key = keys.anthropicApiKey.trim();
        errors.anthropic = await validateAnthropicKey(key);
        if (!errors.anthropic) {
          config.anthropicApiKey = key;
        }
      }
      if (keys.youtubeApiKey) {
        const key = keys.youtubeApiKey.trim();
        errors.youtube = await validateYoutubeKey(key);
        if (!errors.youtube) {
          config.youtubeApiKey = key;
        }
      }
      saveConfig(config);
      if (config.anthropicApiKey && config.youtubeApiKey && !paused && !scheduler.running) {
        scheduler.start(config.intervalMinutes);
        pushStatus("idle", "Keys saved — monitoring started.");
      }
      return errors;
    },
  );

  ipcMain.handle(
    "settings:save",
    (
      _event,
      partial: { intervalMinutes?: number; sourceDisplayId?: number; targetDisplayId?: number },
    ) => {
      if (typeof partial.intervalMinutes === "number" && partial.intervalMinutes > 0) {
        config.intervalMinutes = partial.intervalMinutes;
        if (scheduler.running) {
          scheduler.start(config.intervalMinutes);
        }
      }
      if (typeof partial.sourceDisplayId === "number") {
        config.sourceDisplayId = partial.sourceDisplayId;
      }
      if (typeof partial.targetDisplayId === "number" && partial.targetDisplayId !== config.targetDisplayId) {
        config.targetDisplayId = partial.targetDisplayId;
        if (playerWindow && !playerWindow.isDestroyed()) {
          playerWindow.close();
          playerWindow = null;
        }
        if (currentVideo) {
          sendToPlayer("play-video", {
            videoId: currentVideo.videoId,
            title: currentVideo.title,
            muted: config.muted,
          });
        }
      }
      saveConfig(config);
      pushStatus("idle");
    },
  );

  ipcMain.handle("pipeline:capture-now", () => {
    void runPipeline("manual");
  });

  ipcMain.handle("pipeline:set-paused", (_event, value: boolean) => {
    paused = value;
    if (paused) {
      scheduler.stop();
    } else {
      scheduler.start(config.intervalMinutes);
    }
    pushStatus("idle", paused ? "Paused — no captures will run." : "Resumed.");
  });

  ipcMain.handle("player:set-muted", (_event, value: boolean) => {
    config.muted = value;
    saveConfig(config);
    if (playerWindow && !playerWindow.isDestroyed()) {
      playerWindow.webContents.send("set-muted", value);
    }
  });

  ipcMain.handle("app:quit", () => {
    app.quit();
  });

  const ALLOWED_EXTERNAL = ["https://lechugasweb.com.ar"];
  ipcMain.handle("app:open-external", (_event, url: string) => {
    if (ALLOWED_EXTERNAL.some((allowed) => url === allowed || url.startsWith(`${allowed}/`))) {
      void shell.openExternal(url);
    }
  });
}

app.on("ready", () => {
  // YouTube's embed player rejects requests without a Referer (error 153).
  // The packaged player page loads from file://, which sends none — inject one.
  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: ["https://www.youtube.com/*", "https://www.youtube-nocookie.com/*"] },
    (details, callback) => {
      details.requestHeaders["Referer"] = "https://lechugasweb.com.ar/";
      callback({ requestHeaders: details.requestHeaders });
    },
  );

  config = loadConfig();
  registerIpc();
  createOverlayWindow();
  if (config.anthropicApiKey && config.youtubeApiKey) {
    scheduler.start(config.intervalMinutes);
  }
});

app.on("window-all-closed", () => {
  app.quit();
});
