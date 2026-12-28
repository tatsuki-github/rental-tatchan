import {
  formatEvalSummaryMarkdown,
  runDeterministicEvals,
  runLiveGeminiSmokeEvals,
} from "../src/worker/eval-runner.ts";

async function main() {
  const args = process.argv.slice(2);
  const runLive = args.includes("--live");

  const detSummary = await runDeterministicEvals();
  console.log(formatEvalSummaryMarkdown("deterministic", detSummary));
  if (detSummary.failed > 0) {
    process.exitCode = 1;
    return;
  }

  if (!runLive) {
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.error(
      "GEMINI_API_KEY が未設定のため --live eval を実行できません。",
    );
    process.exitCode = 1;
    return;
  }

  const liveSummary = await runLiveGeminiSmokeEvals({
    apiKey,
    model: process.env.GEMINI_MODEL?.trim() || undefined,
  });
  console.log("");
  console.log(formatEvalSummaryMarkdown("live-gemini", liveSummary));
  if (liveSummary.failed > 0) {
    process.exitCode = 1;
  }
}

await main();
