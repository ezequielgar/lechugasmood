export class Scheduler {
  private timer: NodeJS.Timeout | null = null;
  private intervalMs = 5 * 60_000;
  private nextRunAtMs: number | null = null;

  constructor(private readonly task: () => void) {}

  get running(): boolean {
    return this.timer !== null;
  }

  get nextRunAt(): number | null {
    return this.nextRunAtMs;
  }

  start(intervalMinutes: number): void {
    this.stop();
    this.intervalMs = Math.max(1, intervalMinutes) * 60_000;
    this.scheduleNext();
  }

  stop(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.nextRunAtMs = null;
  }

  private scheduleNext(): void {
    this.nextRunAtMs = Date.now() + this.intervalMs;
    this.timer = setTimeout(() => {
      this.task();
      if (this.timer) {
        this.scheduleNext();
      }
    }, this.intervalMs);
  }
}
