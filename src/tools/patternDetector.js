/**
 * Pattern Detector Tool
 * Identifies anti-patterns, code smells, and architectural issues
 */

export async function patternDetectorTool({ code, pattern_types = ["all"] }) {
  const checkAll = pattern_types.includes("all");
  const findings = [];

  if (checkAll || pattern_types.includes("n+1")) {
    findings.push(...detectNPlusOne(code));
  }

  if (checkAll || pattern_types.includes("magic_numbers")) {
    findings.push(...detectMagicNumbers(code));
  }

  if (checkAll || pattern_types.includes("dead_code")) {
    findings.push(...detectDeadCode(code));
  }

  if (checkAll || pattern_types.includes("duplicates")) {
    findings.push(...detectDuplicates(code));
  }

  if (checkAll || pattern_types.includes("god_object")) {
    findings.push(...detectGodObject(code));
  }

  if (checkAll || pattern_types.includes("callback_hell")) {
    findings.push(...detectCallbackHell(code));
  }

  return {
    success: true,
    findings,
    summary: {
      total: findings.length,
      byCategory: findings.reduce((acc, f) => {
        acc[f.pattern] = (acc[f.pattern] || 0) + 1;
        return acc;
      }, {}),
    },
    maintainabilityScore: Math.max(0, 100 - findings.length * 5),
  };
}

function detectNPlusOne(code) {
  const findings = [];
  const lines = code.split("\n");

  // Look for loops containing DB queries
  let inLoop = false;
  let loopStart = 0;

  lines.forEach((line, i) => {
    if (/\b(for|forEach|map|filter|reduce|while)\b/.test(line)) {
      inLoop = true;
      loopStart = i + 1;
    }

    if (
      inLoop &&
      /\b(find|findOne|findById|query|select|from|where|JOIN|\.get\(|\.fetch\(|await.*db\.|prisma\.|mongoose\.)/i.test(line)
    ) {
      findings.push({
        pattern: "N+1_QUERY",
        severity: "HIGH",
        line: i + 1,
        snippet: line.trim(),
        description: `Database query inside loop (starting line ${loopStart}) — classic N+1 problem`,
        remediation:
          "Move query outside the loop, use batch fetch with IN clause, or use DataLoader pattern",
        performanceImpact: "Can cause 100x+ slowdown at scale",
      });
    }

    if (/^\s*\}/.test(line)) inLoop = false;
  });

  return findings;
}

function detectMagicNumbers(code) {
  const findings = [];
  const lines = code.split("\n");
  const ignore = new Set([0, 1, -1, 2, 100, 1000]); // Common acceptable magic numbers

  lines.forEach((line, i) => {
    // Skip comments, string literals, imports
    if (/^\s*(\/\/|\/\*|\*|import|const\s+\w+\s*=\s*\d|#)/.test(line)) return;

    const numbers = line.match(/\b(\d{2,})\b/g) || [];
    for (const num of numbers) {
      const n = parseInt(num);
      if (!ignore.has(n) && !line.includes("version") && !line.includes("port")) {
        findings.push({
          pattern: "MAGIC_NUMBER",
          severity: "LOW",
          line: i + 1,
          snippet: line.trim().slice(0, 80),
          description: `Magic number ${num} — unexplained numeric literal`,
          remediation: `Extract to named constant: const MAX_RETRY_ATTEMPTS = ${num}`,
        });
        break; // One finding per line
      }
    }
  });

  return findings.slice(0, 10); // Limit to 10 most relevant
}

function detectDeadCode(code) {
  const findings = [];
  const lines = code.split("\n");

  lines.forEach((line, i) => {
    // Code after return
    if (/^\s*return\b/.test(line) && i + 1 < lines.length) {
      const nextLine = lines[i + 1]?.trim();
      if (nextLine && nextLine !== "}" && nextLine !== "" && !nextLine.startsWith("//")) {
        findings.push({
          pattern: "DEAD_CODE",
          severity: "MEDIUM",
          line: i + 2,
          snippet: nextLine.slice(0, 80),
          description: "Unreachable code after return statement",
          remediation: "Remove dead code or restructure logic",
        });
      }
    }
  });

  // Look for TODO/FIXME/HACK comments (tech debt markers)
  lines.forEach((line, i) => {
    if (/\b(TODO|FIXME|HACK|XXX|BUG)\b/.test(line)) {
      findings.push({
        pattern: "TECH_DEBT",
        severity: "LOW",
        line: i + 1,
        snippet: line.trim().slice(0, 80),
        description: "Tech debt marker found",
        remediation: "Address or create a tracked issue",
      });
    }
  });

  return findings;
}

function detectDuplicates(code) {
  const findings = [];
  const lines = code.split("\n");
  const seenBlocks = new Map();

  // Look for identical 5-line blocks
  for (let i = 0; i < lines.length - 5; i++) {
    const block = lines
      .slice(i, i + 5)
      .map((l) => l.trim())
      .join("\n");

    if (block.length < 50) continue; // Skip trivial blocks

    if (seenBlocks.has(block)) {
      findings.push({
        pattern: "DUPLICATE_CODE",
        severity: "MEDIUM",
        line: i + 1,
        description: `Duplicate code block (first seen at line ${seenBlocks.get(block)})`,
        remediation: "Extract to a shared function following DRY principle",
      });
    } else {
      seenBlocks.set(block, i + 1);
    }
  }

  return findings;
}

function detectGodObject(code) {
  const findings = [];

  const methodCount = (code.match(/\b(function\s+\w+|=>\s*{|\w+\s*\()/g) || []).length;
  const lineCount = code.split("\n").length;

  if (lineCount > 500) {
    findings.push({
      pattern: "GOD_OBJECT",
      severity: "HIGH",
      line: 1,
      description: `File has ${lineCount} lines — likely a God Object/Module`,
      remediation: "Split into smaller, focused modules following Single Responsibility Principle",
    });
  }

  if (methodCount > 20) {
    findings.push({
      pattern: "GOD_OBJECT",
      severity: "MEDIUM",
      line: 1,
      description: `${methodCount} functions detected — class/module may have too many responsibilities`,
      remediation: "Group related functionality into separate classes/modules",
    });
  }

  return findings;
}

function detectCallbackHell(code) {
  const findings = [];
  let maxNesting = 0;
  let currentNesting = 0;
  let callbackNesting = 0;
  const lines = code.split("\n");

  lines.forEach((line, i) => {
    if (/function\s*\(|=>\s*\{/.test(line)) callbackNesting++;
    if (/^\s*\}\s*\)/.test(line)) callbackNesting = Math.max(0, callbackNesting - 1);

    if (callbackNesting > 3) {
      findings.push({
        pattern: "CALLBACK_HELL",
        severity: "MEDIUM",
        line: i + 1,
        snippet: line.trim().slice(0, 80),
        description: `Callback nesting depth ${callbackNesting} — pyramid of doom`,
        remediation: "Refactor using async/await, Promises, or named functions",
      });
      callbackNesting = 0; // Reset to avoid duplicate findings
    }
  });

  return findings;
}
