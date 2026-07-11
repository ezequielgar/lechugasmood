import type { PlayVideoPayload } from "./global";

let currentVideoId: string | null = null;
let muted = false;

function render(): void {
  const frame = document.getElementById("frame") as HTMLIFrameElement;
  const idle = document.getElementById("idle") as HTMLDivElement;
  if (!currentVideoId) {
    frame.removeAttribute("src");
    idle.style.display = "flex";
    return;
  }
  idle.style.display = "none";
  const params = new URLSearchParams({
    autoplay: "1",
    mute: muted ? "1" : "0",
    controls: "0",
    loop: "1",
    playlist: currentVideoId, // required by the embed API for loop to work
    rel: "0",
    iv_load_policy: "3",
    disablekb: "1",
    fs: "0",
  });
  frame.src = `https://www.youtube.com/embed/${currentVideoId}?${params.toString()}`;
}

window.lechugas.onPlayVideo((video: PlayVideoPayload) => {
  currentVideoId = video.videoId;
  muted = video.muted;
  render();
});

window.lechugas.onSetMuted((value: boolean) => {
  if (muted !== value) {
    muted = value;
    render();
  }
});
