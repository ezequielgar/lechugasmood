export interface DisplayInfo {
  id: number;
  label: string;
  primary: boolean;
}

export interface UiConfig {
  hasAnthropicKey: boolean;
  hasYoutubeKey: boolean;
  intervalMinutes: number;
  sourceDisplayId: number | null;
  targetDisplayId: number | null;
  muted: boolean;
  paused: boolean;
}

export interface KeyErrors {
  anthropic: string | null;
  youtube: string | null;
}

export interface StatusUpdate {
  state: "idle" | "capturing" | "analyzing" | "searching" | "error";
  mood: string | null;
  videoTitle: string | null;
  nextCaptureAt: number | null;
  paused: boolean;
  message: string | null;
}

export interface PlayVideoPayload {
  videoId: string;
  title: string;
  muted: boolean;
}

declare global {
  interface Window {
    lechugas: {
      getDisplays: () => Promise<DisplayInfo[]>;
      getConfig: () => Promise<UiConfig>;
      saveKeys: (keys: { anthropicApiKey?: string; youtubeApiKey?: string }) => Promise<KeyErrors>;
      saveSettings: (partial: {
        intervalMinutes?: number;
        sourceDisplayId?: number;
        targetDisplayId?: number;
      }) => Promise<void>;
      captureNow: () => Promise<void>;
      setPaused: (value: boolean) => Promise<void>;
      setMuted: (value: boolean) => Promise<void>;
      quit: () => Promise<void>;
      openExternal: (url: string) => Promise<void>;
      onStatus: (callback: (status: StatusUpdate) => void) => void;
      onPlayVideo: (callback: (video: PlayVideoPayload) => void) => void;
      onSetMuted: (callback: (muted: boolean) => void) => void;
    };
  }
}
