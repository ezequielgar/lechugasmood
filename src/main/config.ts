import { app } from "electron";
import * as fs from "node:fs";
import * as path from "node:path";

export interface AppConfig {
  anthropicApiKey: string;
  youtubeApiKey: string;
  intervalMinutes: number;
  sourceDisplayId: number | null;
  targetDisplayId: number | null;
  muted: boolean;
}

const DEFAULTS: AppConfig = {
  anthropicApiKey: "",
  youtubeApiKey: "",
  intervalMinutes: 5,
  sourceDisplayId: null,
  targetDisplayId: null,
  muted: false,
};

// Keys live in the user's profile (userData), never inside the repo tree.
function configPath(): string {
  return path.join(app.getPath("userData"), "config.json");
}

export function loadConfig(): AppConfig {
  try {
    const raw = fs.readFileSync(configPath(), "utf-8");
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveConfig(config: AppConfig): void {
  fs.mkdirSync(path.dirname(configPath()), { recursive: true });
  fs.writeFileSync(configPath(), JSON.stringify(config, null, 2), "utf-8");
}
