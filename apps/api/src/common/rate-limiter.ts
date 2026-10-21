import { Injectable } from '@nestjs/common';

/** Sliding-window request counter kept in memory (one instance per API process). */
@Injectable()
export class RateLimiter {
  private readonly hits = new Map<string, number[]>();
  private lastSweep = Date.now();

  /** Records a hit and returns the number of seconds to wait when the limit is exceeded, else 0. */
  hit(key: string, limit: number, windowMs = 60_000): number {
    const now = Date.now();
    this.sweep(now, windowMs);
    const arr = (this.hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (arr.length >= limit) {
      this.hits.set(key, arr);
      return Math.max(1, Math.ceil((windowMs - (now - arr[0])) / 1000));
    }
    arr.push(now);
    this.hits.set(key, arr);
    return 0;
  }

  reset(): void {
    this.hits.clear();
  }

  private sweep(now: number, windowMs: number): void {
    if (now - this.lastSweep < windowMs) return;
    this.lastSweep = now;
    for (const [k, arr] of this.hits) {
      if (!arr.length || now - arr[arr.length - 1] > windowMs) this.hits.delete(k);
    }
  }
}
