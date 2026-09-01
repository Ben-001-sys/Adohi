#!/usr/bin/env node
"use strict";

// Must be set before Playwright's CLI loads the browser registry.
process.env.PLAYWRIGHT_CHROMIUM_USE_HEADLESS_SHELL = "0";

const { spawnSync } = require("node:child_process");
const path = require("node:path");

const root = path.join(__dirname, "..", "..");
const cli = path.join(root, "node_modules", "@playwright", "test", "cli.js");

const result = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], {
  cwd: root,
  stdio: "inherit",
  env: process.env,
});

process.exit(result.status ?? 1);
