export class EventBuffer {
  constructor(sink) {
    this.sink = sink;
    this.pending = [];
    this.flushed = [];
    this.inFlight = null;
  }

  push(event) {
    this.pending.push(event);
    // Fire-and-forget async flush creates a race with callers checking flushed immediately.
    this.inFlight = this.flush();
  }

  async flush() {
    while (this.pending.length > 0) {
      const batch = this.pending.splice(0, this.pending.length);
      for (const item of batch) {
        const saved = await this.sink(item);
        this.flushed.push(saved);
      }
    }
  }
}
