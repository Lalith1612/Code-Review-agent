#!/usr/bin/env node
/**
 * CodeReview Agent — CLI Interface
 * Usage: node cli.js <file> [options]
 */

import { readFileSync } from "fs";
import { extname, resolve } from "path";
import { CodeReviewAgent } from "./src/agent.js";
import { Evaluator } from "./src/evaluator/index.js";
import readline from "readline";

const LANGUAGE_MAP = {
  ".js": "javascript",
  ".ts": "typescript",
  ".jsx": "javascript",
  ".tsx": "typescript",
  ".py": "python",
  ".java": "java",
  ".go": "go",
  ".rb": "ruby",
  ".php": "php",
  ".cs": "csharp",
  ".cpp": "cpp",
  ".c": "c",
  ".rs": "rust",
};

async function main() {
  const args = process.argv.slice(2);

  if (args.includes("--help") || args.length === 0) {
    printHelp();
    return;
  }

  if (args.includes("--benchmark")) {
    await runBenchmark();
    return;
  }

  // Validate API key
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("❌ Error: ANTHROPIC_API_KEY environment variable not set");
    console.error("   Run: export ANTHROPIC_API_KEY=your_key_here");
    process.exit(1);
  }

  const filePath = args[0];

  if (!filePath) {
    console.error("❌ Error: No file path provided");
    printHelp();
    process.exit(1);
  }

  let code;
  try {
    code = readFileSync(resolve(filePath), "utf-8");
  } catch (error) {
    console.error(`❌ Error reading file: ${error.message}`);
    process.exit(1);
  }

  const ext = extname(filePath);
  const language = LANGUAGE_MAP[ext] || "unknown";

  // Parse options
  const options = {
    focus: [],
    depth: "standard",
  };

  if (args.includes("--security")) options.focus.push("security");
  if (args.includes("--performance")) options.focus.push("performance");
  if (args.includes("--deep")) options.depth = "deep";

  console.log("\n🔍 CodeReview Agent v1.0.0");
  console.log("═".repeat(50));
  console.log(`📁 File: ${filePath}`);
  console.log(`💻 Language: ${language}`);
  if (options.focus.length > 0) console.log(`🎯 Focus: ${options.focus.join(", ")}`);
  console.log("═".repeat(50));
  console.log("⏳ Analyzing...\n");

  const agent = new CodeReviewAgent();
  const startTime = Date.now();

  try {
    const review = await agent.review(code, {
      language,
      focus: options.focus.length > 0 ? options.focus : undefined,
    });

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(review);
    console.log("\n" + "═".repeat(50));
    console.log(`⏱  Completed in ${elapsed}s`);

    const metrics = agent.getMetrics();
    console.log(`📊 Performance Score: ${metrics.performanceScore.total}/10,000 (${metrics.performanceScore.grade})`);

    // Interactive follow-up mode
    if (args.includes("--interactive")) {
      await interactiveMode(agent);
    }
  } catch (error) {
    console.error("\n❌ Review failed:", error.message);
    if (error.status === 401) {
      console.error("   Check your ANTHROPIC_API_KEY is valid");
    }
    process.exit(1);
  }
}

async function interactiveMode(agent) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  console.log("\n💬 Interactive mode — ask follow-up questions (type 'exit' to quit)\n");

  const ask = () => {
    rl.question("You: ", async (input) => {
      if (input.toLowerCase() === "exit") {
        rl.close();
        return;
      }

      try {
        const response = await agent.followUp(input);
        console.log("\nAgent:", response, "\n");
      } catch (error) {
        console.error("Error:", error.message);
      }

      ask();
    });
  };

  ask();
}

async function runBenchmark() {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("❌ ANTHROPIC_API_KEY required for benchmark");
    process.exit(1);
  }

  console.log("\n🏆 CodeReview Agent — Benchmark Mode");
  console.log("═".repeat(50));

  const agent = new CodeReviewAgent();
  const evaluator = new Evaluator();
  const results = await evaluator.runBenchmark(agent);

  console.log("\n📈 Final Score:", results.agentScore, "/ 10,000");
  console.log("   Grade:", agent.evaluator._getGrade(results.agentScore));
}

function printHelp() {
  console.log(`
🔍 CodeReview Agent v1.0.0 — AI-Powered Code Security & Quality Reviewer

USAGE:
  node cli.js <file> [options]
  node cli.js --benchmark

OPTIONS:
  --security        Focus on security vulnerabilities
  --performance     Focus on performance issues  
  --deep            Run deep analysis (slower, more thorough)
  --interactive     Enable follow-up Q&A after review
  --benchmark       Run performance benchmark suite
  --help            Show this help

EXAMPLES:
  node cli.js src/auth.js --security
  node cli.js src/api.js --performance --deep
  node cli.js src/app.js --interactive
  ANTHROPIC_API_KEY=sk-... node cli.js app.js

ENVIRONMENT:
  ANTHROPIC_API_KEY    Your Anthropic API key (required)
  AGENT_MODEL          Model to use (default: claude-opus-4-5)
  AGENT_MAX_TOKENS     Max tokens per response (default: 8192)
`);
}

main();
