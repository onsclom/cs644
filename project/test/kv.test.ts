import { describe, test, expect, beforeAll, beforeEach, afterAll } from "bun:test";
import { join } from "path";
import { unlinkSync } from "fs";

const PROJECT_DIR = join(import.meta.dir, "..");
const KV_BIN = join(PROJECT_DIR, "kv");
const DB_PATH = join(PROJECT_DIR, "kv.db");

function kv(...args: string[]) {
  const result = Bun.spawnSync([KV_BIN, ...args], { cwd: PROJECT_DIR });
  return {
    stdout: result.stdout.toString().trimEnd(),
    stderr: result.stderr.toString().trimEnd(),
    exitCode: result.exitCode,
  };
}

function cleanDb() {
  try {
    unlinkSync(DB_PATH);
  } catch {}
}

beforeAll(() => {
  const result = Bun.spawnSync(["bash", "build.sh"], { cwd: PROJECT_DIR });
  if (result.exitCode !== 0) {
    throw new Error(`Build failed: ${result.stderr.toString()}`);
  }
});

beforeEach(() => {
  cleanDb();
});

afterAll(() => {
  cleanDb();
});

describe("argument handling", () => {
  test("no arguments prints usage to stderr", () => {
    const result = kv();
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("Usage:");
  });

  test("unknown command prints error to stderr", () => {
    const result = kv("delete");
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("Unknown command: delete");
  });

  test("get without key prints usage", () => {
    const result = kv("get");
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("Usage:");
  });

  test("set without value prints usage", () => {
    const result = kv("set", "mykey");
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("Usage:");
  });
});

describe("set", () => {
  test("set returns success", () => {
    const result = kv("set", "name", "alice");
    expect(result.exitCode).toBe(0);
  });

  test("set creates the db file", () => {
    kv("set", "name", "alice");
    expect(Bun.file(DB_PATH).size).toBeGreaterThan(0);
  });
});

describe("get", () => {
  test("get retrieves a set value", () => {
    kv("set", "name", "alice");
    const result = kv("get", "name");
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe("alice");
  });

  test("get missing key returns error", () => {
    kv("set", "name", "alice");
    const result = kv("get", "nonexistent");
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("Key not found");
  });

  test("get from nonexistent db returns error", () => {
    const result = kv("get", "anything");
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("Key not found");
  });
});

describe("overwrite", () => {
  test("later set overrides earlier set", () => {
    kv("set", "color", "red");
    kv("set", "color", "blue");
    const result = kv("get", "color");
    expect(result.stdout).toBe("blue");
  });

  test("other keys are not affected by overwrite", () => {
    kv("set", "a", "1");
    kv("set", "b", "2");
    kv("set", "a", "3");
    expect(kv("get", "a").stdout).toBe("3");
    expect(kv("get", "b").stdout).toBe("2");
  });
});

describe("multiple keys", () => {
  test("can store and retrieve many keys", () => {
    for (let i = 0; i < 100; i++) {
      kv("set", `key${i}`, `value${i}`);
    }
    for (let i = 0; i < 100; i++) {
      expect(kv("get", `key${i}`).stdout).toBe(`value${i}`);
    }
  });
});

describe("key size limits", () => {
  test("rejects key that is too long", () => {
    const longKey = "k".repeat(256);
    const result = kv("set", longKey, "val");
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("too long");
  });

  test("rejects value that is too long", () => {
    const longValue = "v".repeat(256);
    const result = kv("set", "key", longValue);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("too long");
  });

  test("accepts key at max length", () => {
    const maxKey = "k".repeat(255);
    const result = kv("set", maxKey, "val");
    expect(result.exitCode).toBe(0);
    expect(kv("get", maxKey).stdout).toBe("val");
  });
});
