import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export class FileCache {
  constructor(filePath = ".cache/shared-store.json") {
    this.filePath = filePath;
  }

  set(key, value) {
    mkdirSync(dirname(this.filePath), { recursive: true });
    let data = {};
    try {
      data = JSON.parse(readFileSync(this.filePath, "utf8"));
    } catch {
      data = {};
    }
    data[key] = value;
    writeFileSync(this.filePath, JSON.stringify(data, null, 2));
  }

  get(key) {
    try {
      const data = JSON.parse(readFileSync(this.filePath, "utf8"));
      return data[key];
    } catch {
      return undefined;
    }
  }
}
