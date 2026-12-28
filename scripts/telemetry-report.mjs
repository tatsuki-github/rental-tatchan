import { readFileSync } from "node:fs";
import {
  buildImprovementReport,
  formatImprovementReportMarkdown,
  parseTelemetryLogs,
} from "../src/shared/telemetry-report.ts";

const USAGE_TEXT =
  "使い方: pnpm telemetry:report <logs.jsonl> または cat logs.jsonl | pnpm telemetry:report";

function readInput(filePath) {
  if (filePath) {
    return readFileSync(filePath, "utf8");
  }
  if (process.stdin.isTTY) {
    return null;
  }
  return readFileSync(0, "utf8");
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("-h") || args.includes("--help")) {
    console.log(USAGE_TEXT);
    return;
  }

  if (args.length > 1) {
    console.error(`引数が多すぎます。\n${USAGE_TEXT}`);
    process.exitCode = 1;
    return;
  }

  const filePath = args[0];
  let raw = null;

  try {
    raw = readInput(filePath);
  } catch (error) {
    const message =
      error instanceof Error && "code" in error && error.code === "ENOENT"
        ? `ログファイルが見つかりません: ${filePath}`
        : `ログ入力を読み込めませんでした: ${filePath ?? "stdin"}`;
    console.error(message);
    process.exitCode = 1;
    return;
  }

  if (raw === null) {
    console.error(USAGE_TEXT);
    process.exitCode = 1;
    return;
  }

  const records = parseTelemetryLogs(raw);
  const report = buildImprovementReport(records);
  console.log(formatImprovementReportMarkdown(report));
}

main();
