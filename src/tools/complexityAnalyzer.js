/**
 * Complexity Analyzer Tool
 * Calculates cyclomatic and cognitive complexity metrics
 */

export async function complexityAnalyzerTool({ code, language = "javascript" }) {
  const lines = code.split("\n");
  const metrics = {
    cyclomaticComplexity: calculateCyclomatic(code),
    cognitiveComplexity: calculateCognitive(code),
    linesOfCode: lines.filter((l) => l.trim() && !l.trim().startsWith("//")).length,
    totalLines: lines.length,
    nestingDepth: calculateMaxNesting(code),
    functionCount: countFunctions(code, language),
    longFunctions: findLongFunctions(code),
    hotspots: [],
    recommendations: [],
  };

  // Identify hotspots
  if (metrics.cyclomaticComplexity > 10) {
    metrics.hotspots.push({
      type: "HIGH_CYCLOMATIC_COMPLEXITY",
      value: metrics.cyclomaticComplexity,
      threshold: 10,
      impact: "Hard to test — requires many test cases",
    });
  }

  if (metrics.nestingDepth > 4) {
    metrics.hotspots.push({
      type: "DEEP_NESTING",
      value: metrics.nestingDepth,
      threshold: 4,
      impact: "Cognitive overload for readers",
    });
  }

  // Generate recommendations
  if (metrics.cyclomaticComplexity > 10) {
    metrics.recommendations.push(
      "Extract complex conditionals into well-named functions",
      "Consider using early returns to reduce nesting",
      "Apply strategy pattern for multiple code paths"
    );
  }

  if (metrics.longFunctions.length > 0) {
    metrics.recommendations.push(
      `${metrics.longFunctions.length} function(s) exceed 50 lines — extract sub-functions`,
      "Apply Single Responsibility Principle"
    );
  }

  // Calculate complexity score (0-100, lower is better)
  const complexityScore = Math.min(
    100,
    metrics.cyclomaticComplexity * 3 + metrics.nestingDepth * 5
  );

  return {
    success: true,
    metrics,
    complexityScore,
    rating: complexityScore < 20 ? "Excellent" : complexityScore < 40 ? "Good" : complexityScore < 60 ? "Fair" : "Poor",
    summary: `Cyclomatic: ${metrics.cyclomaticComplexity}, Cognitive: ${metrics.cognitiveComplexity}, Max Nesting: ${metrics.nestingDepth}`,
  };
}

function calculateCyclomatic(code) {
  // Count decision points: if, else if, for, while, case, catch, &&, ||, ternary
  const patterns = [
    /\bif\b/g,
    /\belse\s+if\b/g,
    /\bfor\b/g,
    /\bwhile\b/g,
    /\bcase\b/g,
    /\bcatch\b/g,
    /&&/g,
    /\|\|/g,
    /\?[^:]/g, // ternary
  ];

  let count = 1; // Base complexity
  for (const pattern of patterns) {
    const matches = code.match(pattern);
    if (matches) count += matches.length;
  }
  return count;
}

function calculateCognitive(code) {
  // Simplified cognitive complexity (Sonar's algorithm approximation)
  let complexity = 0;
  let nesting = 0;
  const lines = code.split("\n");

  for (const line of lines) {
    const trimmed = line.trim();

    // Increment for structural elements (with nesting bonus)
    if (/\b(if|for|while|switch)\b/.test(trimmed)) {
      complexity += 1 + nesting;
      nesting++;
    }
    // Decrement nesting at closing braces
    else if (trimmed === "}" || trimmed === "};") {
      nesting = Math.max(0, nesting - 1);
    }
    // Boolean operators add flat complexity
    else if (/&&|\|\|/.test(trimmed)) {
      complexity += (trimmed.match(/&&|\|\|/g) || []).length;
    }
  }

  return complexity;
}

function calculateMaxNesting(code) {
  let maxDepth = 0;
  let currentDepth = 0;

  for (const char of code) {
    if (char === "{") {
      currentDepth++;
      maxDepth = Math.max(maxDepth, currentDepth);
    } else if (char === "}") {
      currentDepth = Math.max(0, currentDepth - 1);
    }
  }

  return maxDepth;
}

function countFunctions(code, language) {
  const patterns = {
    javascript: /\bfunction\b|\b=>\s*{|\basync\b.*\bfunction\b/g,
    python: /\bdef\s+\w+/g,
    java: /\b(public|private|protected|static)\s+\w+\s+\w+\s*\(/g,
  };

  const pattern = patterns[language] || patterns.javascript;
  const matches = code.match(pattern);
  return matches ? matches.length : 0;
}

function findLongFunctions(code) {
  const longFunctions = [];
  const functionPattern = /function\s+(\w+)\s*\([^)]*\)\s*\{/g;
  let match;

  while ((match = functionPattern.exec(code)) !== null) {
    const start = match.index;
    let depth = 0;
    let end = start;

    for (let i = start; i < code.length; i++) {
      if (code[i] === "{") depth++;
      else if (code[i] === "}") {
        depth--;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }

    const functionCode = code.slice(start, end);
    const lineCount = functionCode.split("\n").length;

    if (lineCount > 50) {
      longFunctions.push({ name: match[1], lineCount });
    }
  }

  return longFunctions;
}
