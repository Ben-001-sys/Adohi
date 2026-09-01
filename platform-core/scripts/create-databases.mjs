#!/usr/bin/env node
import { execFileSync } from "node:child_process";

const names = ["adohi_platform", "adohi_platform_test"];

for (const name of names) {
  const exists = execFileSync(
    "docker",
    ["exec", "sso-test-postgres", "psql", "-U", "postgres", "-tAc", `SELECT 1 FROM pg_database WHERE datname = '${name}'`],
    { encoding: "utf8" },
  ).trim();
  if (exists === "1") {
    console.log(`${name} already exists`);
    continue;
  }
  execFileSync(
    "docker",
    ["exec", "sso-test-postgres", "psql", "-U", "postgres", "-c", `CREATE DATABASE ${name}`],
    { stdio: "inherit" },
  );
  console.log(`created ${name}`);
}
