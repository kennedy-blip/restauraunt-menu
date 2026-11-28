/**
 * Render & Vite compatibility bridge:
 * Ensures Python 3 + Jinja2 is available (bootstrapping into .pydeps if needed)
 * and builds the static site from menu_site/ into the target output directory.
 */

import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveRepoRoot(explicitRoot) {
  if (explicitRoot) return path.resolve(explicitRoot);
  const candidate = path.resolve(__dirname, "..");
  if (fs.existsSync(path.join(candidate, "menu_site", "build.py"))) {
    return candidate;
  }
  return process.cwd();
}

const outArgIndex = process.argv.indexOf("--out");
const REPO_ROOT = resolveRepoRoot();
const OUT_DIR = path.resolve(
  REPO_ROOT,
  outArgIndex !== -1 && process.argv[outArgIndex + 1]
    ? process.argv[outArgIndex + 1]
    : "dist"
);

function buildPythonEnv(pydepsDir) {
  const existing = process.env.PYTHONPATH || "";
  const parts = [pydepsDir, existing].filter(Boolean);
  return {
    ...process.env,
    PYTHONPATH: parts.join(path.delimiter),
  };
}

function findPython(repoRoot) {
  const candidates = [
    path.join(repoRoot, ".venv", "bin", "python"),
    "python3.11",
    "python3",
    "python",
  ];
  for (const candidate of candidates) {
    if (candidate.includes(path.sep) && !fs.existsSync(candidate)) {
      continue;
    }
    const probe = spawnSync(
      candidate,
      ["-c", "import sys; assert sys.version_info >= (3, 10)"],
      { stdio: "ignore" }
    );
    if (probe.status === 0) {
      return candidate;
    }
  }
  throw new Error(
    "Python 3.10+ is required to build the Savory Spoon static site, but was not found on PATH."
  );
}

function hasJinja2(pythonBin, env) {
  const probe = spawnSync(pythonBin, ["-c", "import jinja2"], {
    env,
    stdio: "ignore",
  });
  return probe.status === 0;
}

function ensureJinja2(pythonBin, env, repoRoot, pydepsDir, requirementsFile) {
  if (hasJinja2(pythonBin, env)) {
    return;
  }

  console.log("[render-bridge] Jinja2 not found; installing into .pydeps...");
  fs.mkdirSync(pydepsDir, { recursive: true });

  const pipCheck = spawnSync(pythonBin, ["-m", "pip", "--version"], {
    stdio: "ignore",
  });
  if (pipCheck.status !== 0) {
    execFileSync(pythonBin, ["-m", "ensurepip", "--user"], {
      cwd: repoRoot,
      stdio: "inherit",
    });
  }

  execFileSync(
    pythonBin,
    [
      "-m",
      "pip",
      "install",
      "--no-cache-dir",
      "--upgrade",
      "--target",
      pydepsDir,
      "-r",
      requirementsFile,
    ],
    {
      cwd: repoRoot,
      stdio: "inherit",
    }
  );
}

export function buildPythonStaticSite(outDir = OUT_DIR, explicitRoot) {
  const repoRoot = resolveRepoRoot(explicitRoot);
  const pydepsDir = path.join(repoRoot, ".pydeps");
  const requirementsFile = path.join(repoRoot, "menu_site", "requirements.txt");
  const buildScript = path.join(repoRoot, "menu_site", "build.py");
  const dataFile = path.join(repoRoot, "menu_site", "data", "menu.json");

  const pythonBin = findPython(repoRoot);
  const env = buildPythonEnv(pydepsDir);
  ensureJinja2(pythonBin, env, repoRoot, pydepsDir, requirementsFile);

  execFileSync(
    pythonBin,
    [buildScript, "--data", dataFile, "--out", outDir],
    {
      cwd: repoRoot,
      env,
      stdio: "inherit",
    }
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  buildPythonStaticSite(OUT_DIR, REPO_ROOT);
}
