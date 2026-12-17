export class TokenBucket {
  constructor({ capacity = 3, refillIntervalMs = 25, now = () => Date.now() } = {}) {
    this.capacity = capacity;
    this.tokens = 0;
    this.refillIntervalMs = refillIntervalMs;
    this.now = now;
    this.lastRefillAt = this.now();
  }

  refill() {
    const elapsed = this.now() - this.lastRefillAt;
    if (elapsed >= this.refillIntervalMs) {
      const gained = Math.floor(elapsed / this.refillIntervalMs);
      this.tokens = Math.min(this.capacity, this.tokens + gained);
      this.lastRefillAt += gained * this.refillIntervalMs;
    }
  }

  take() {
    this.refill();
    if (this.tokens <= 0) return false;
    this.tokens -= 1;
    return true;
  }
}
