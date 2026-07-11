import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("lechugas", {
  getDisplays: () => ipcRenderer.invoke("displays:list"),
  getConfig: () => ipcRenderer.invoke("config:get"),
  saveKeys: (keys: { anthropicApiKey?: string; youtubeApiKey?: string }) =>
    ipcRenderer.invoke("keys:save", keys),
  saveSettings: (partial: {
    intervalMinutes?: number;
    sourceDisplayId?: number;
    targetDisplayId?: number;
  }) => ipcRenderer.invoke("settings:save", partial),
  captureNow: () => ipcRenderer.invoke("pipeline:capture-now"),
  setPaused: (value: boolean) => ipcRenderer.invoke("pipeline:set-paused", value),
  setMuted: (value: boolean) => ipcRenderer.invoke("player:set-muted", value),
  quit: () => ipcRenderer.invoke("app:quit"),
  openExternal: (url: string) => ipcRenderer.invoke("app:open-external", url),
  onStatus: (callback: (status: unknown) => void) => {
    ipcRenderer.on("status", (_event, status) => callback(status));
  },
  onPlayVideo: (callback: (video: unknown) => void) => {
    ipcRenderer.on("play-video", (_event, video) => callback(video));
  },
  onSetMuted: (callback: (muted: boolean) => void) => {
    ipcRenderer.on("set-muted", (_event, muted) => callback(muted));
  },
});
