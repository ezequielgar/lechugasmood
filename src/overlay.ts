import type { DisplayInfo, StatusUpdate, UiConfig } from "./global";

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
};

const viewSetup = $<HTMLElement>("view-setup");
const viewMain = $<HTMLElement>("view-main");
const inputAnthropic = $<HTMLInputElement>("input-anthropic");
const inputYoutube = $<HTMLInputElement>("input-youtube");
const errorAnthropic = $<HTMLParagraphElement>("error-anthropic");
const errorYoutube = $<HTMLParagraphElement>("error-youtube");
const setupStatus = $<HTMLParagraphElement>("setup-status");
const btnSaveKeys = $<HTMLButtonElement>("btn-save-keys");
const selectSource = $<HTMLSelectElement>("select-source");
const selectTarget = $<HTMLSelectElement>("select-target");
const selectInterval = $<HTMLSelectElement>("select-interval");
const btnCapture = $<HTMLButtonElement>("btn-capture");
const btnPause = $<HTMLButtonElement>("btn-pause");
const btnMute = $<HTMLButtonElement>("btn-mute");
const statusState = $<HTMLDivElement>("status-state");
const statusMood = $<HTMLDivElement>("status-mood");
const statusVideo = $<HTMLDivElement>("status-video");
const statusCountdown = $<HTMLDivElement>("status-countdown");
const logLine = $<HTMLParagraphElement>("log-line");

let config: UiConfig;
let nextCaptureAt: number | null = null;

function showView(view: "setup" | "main"): void {
  viewSetup.classList.toggle("hidden", view !== "setup");
  viewMain.classList.toggle("hidden", view !== "main");
}

function fillDisplaySelect(select: HTMLSelectElement, displays: DisplayInfo[], selected: number | null, preferPrimary: boolean): void {
  select.innerHTML = "";
  for (const d of displays) {
    const option = document.createElement("option");
    option.value = String(d.id);
    option.textContent = d.label;
    select.appendChild(option);
  }
  const fallback = preferPrimary
    ? displays.find((d) => d.primary)
    : displays.find((d) => !d.primary) ?? displays[displays.length - 1];
  const chosen = displays.find((d) => d.id === selected) ?? fallback ?? displays[0];
  if (chosen) select.value = String(chosen.id);
}

function setError(el: HTMLParagraphElement, message: string | null): void {
  el.textContent = message ?? "";
  el.classList.toggle("hidden", !message);
}

async function saveKeys(): Promise<void> {
  const anthropicApiKey = inputAnthropic.value.trim();
  const youtubeApiKey = inputYoutube.value.trim();
  if (!anthropicApiKey && !config.hasAnthropicKey) {
    setError(errorAnthropic, "Anthropic key is required.");
    return;
  }
  if (!youtubeApiKey && !config.hasYoutubeKey) {
    setError(errorYoutube, "YouTube key is required.");
    return;
  }

  btnSaveKeys.disabled = true;
  setupStatus.textContent = "Validating keys against the APIs…";
  try {
    const errors = await window.lechugas.saveKeys({
      anthropicApiKey: anthropicApiKey || undefined,
      youtubeApiKey: youtubeApiKey || undefined,
    });
    setError(errorAnthropic, errors.anthropic);
    setError(errorYoutube, errors.youtube);
    config = await window.lechugas.getConfig();
    if (config.hasAnthropicKey && config.hasYoutubeKey && !errors.anthropic && !errors.youtube) {
      setupStatus.textContent = "";
      inputAnthropic.value = "";
      inputYoutube.value = "";
      showView("main");
    } else {
      setupStatus.textContent = "Fix the keys above and try again.";
    }
  } finally {
    btnSaveKeys.disabled = false;
  }
}

function applyStatus(status: StatusUpdate): void {
  statusState.textContent = status.paused ? "paused" : status.state;
  statusState.classList.toggle("error", status.state === "error");
  statusMood.textContent = status.mood ?? "No ambience detected yet";
  statusVideo.textContent = status.videoTitle ? `▶ ${status.videoTitle}` : "";
  nextCaptureAt = status.nextCaptureAt;
  if (status.message) {
    logLine.textContent = status.message;
  }
  btnPause.textContent = status.paused ? "Resume" : "Pause";
}

function tickCountdown(): void {
  if (!nextCaptureAt || config?.paused) {
    statusCountdown.textContent = "";
    return;
  }
  const seconds = Math.max(0, Math.round((nextCaptureAt - Date.now()) / 1000));
  const mm = Math.floor(seconds / 60);
  const ss = String(seconds % 60).padStart(2, "0");
  statusCountdown.textContent = `Next capture in ${mm}:${ss}`;
}

async function init(): Promise<void> {
  config = await window.lechugas.getConfig();
  const displays = await window.lechugas.getDisplays();
  fillDisplaySelect(selectSource, displays, config.sourceDisplayId, true);
  fillDisplaySelect(selectTarget, displays, config.targetDisplayId, false);
  selectInterval.value = String(config.intervalMinutes);
  btnMute.textContent = config.muted ? "Unmute" : "Mute";
  btnPause.textContent = config.paused ? "Resume" : "Pause";

  // Persist the resolved defaults so main uses the same displays we show.
  await window.lechugas.saveSettings({
    sourceDisplayId: Number(selectSource.value),
    targetDisplayId: Number(selectTarget.value),
  });

  showView(config.hasAnthropicKey && config.hasYoutubeKey ? "main" : "setup");

  window.lechugas.onStatus(applyStatus);
  setInterval(tickCountdown, 1000);

  btnSaveKeys.addEventListener("click", () => void saveKeys());
  $<HTMLButtonElement>("btn-settings").addEventListener("click", () => showView("setup"));
  $<HTMLButtonElement>("btn-quit").addEventListener("click", () => void window.lechugas.quit());
  $<HTMLAnchorElement>("branding-link").addEventListener("click", (event) => {
    event.preventDefault();
    void window.lechugas.openExternal("https://lechugasweb.com.ar");
  });
  btnCapture.addEventListener("click", () => void window.lechugas.captureNow());
  btnPause.addEventListener("click", async () => {
    config.paused = !config.paused;
    btnPause.textContent = config.paused ? "Resume" : "Pause";
    await window.lechugas.setPaused(config.paused);
  });
  btnMute.addEventListener("click", async () => {
    config.muted = !config.muted;
    btnMute.textContent = config.muted ? "Unmute" : "Mute";
    await window.lechugas.setMuted(config.muted);
  });
  selectSource.addEventListener("change", () =>
    void window.lechugas.saveSettings({ sourceDisplayId: Number(selectSource.value) }),
  );
  selectTarget.addEventListener("change", () =>
    void window.lechugas.saveSettings({ targetDisplayId: Number(selectTarget.value) }),
  );
  selectInterval.addEventListener("change", () =>
    void window.lechugas.saveSettings({ intervalMinutes: Number(selectInterval.value) }),
  );
}

void init();
