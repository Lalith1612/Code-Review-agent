import { complexityAnalyzerTool } from "./complexityAnalyzer.js";
import { securityScannerTool } from "./securityScanner.js";
import { dependencyAuditorTool } from "./dependencyAuditor.js";
import { patternDetectorTool } from "./patternDetector.js";

// Export tool definitions for Anthropic API
export const tools = [
  {
    name: "analyze_complexity",
    description:
      "Analyze cyclomatic and cognitive complexity of code. Returns complexity scores, hotspots, and refactoring recommendations.",
    input_schema: {
      type: "object",
      properties: {
        code: {
          type: "string",
          description: "The source code to analyze",
        },
        language: {
          type: "string",
          description: "Programming language (javascript, python, java, etc.)",
        },
      },
      required: ["code"],
    },
    execute: complexityAnalyzerTool,
  },
  {
    name: "scan_security",
    description:
      "Scan code for security vulnerabilities including OWASP Top 10, injection flaws, authentication issues, and cryptographic weaknesses.",
    input_schema: {
      type: "object",
      properties: {
        code: {
          type: "string",
          description: "The source code to scan",
        },
        scan_depth: {
          type: "string",
          enum: ["quick", "standard", "deep"],
          description: "Depth of security scan",
        },
      },
      required: ["code"],
    },
    execute: securityScannerTool,
  },
  {
    name: "audit_dependencies",
    description:
      "Audit package dependencies for known CVEs, outdated versions, and license compliance issues.",
    input_schema: {
      type: "object",
      properties: {
        dependencies: {
          type: "object",
          description:
            "Package dependencies object (from package.json, requirements.txt parsed as object, etc.)",
        },
        ecosystem: {
          type: "string",
          enum: ["npm", "pip", "maven", "gem"],
          description: "Package ecosystem",
        },
      },
      required: ["dependencies", "ecosystem"],
    },
    execute: dependencyAuditorTool,
  },
  {
    name: "detect_patterns",
    description:
      "Detect anti-patterns, code smells, and architectural issues. Identifies N+1 queries, god objects, circular dependencies, and more.",
    input_schema: {
      type: "object",
      properties: {
        code: {
          type: "string",
          description: "The source code to analyze",
        },
        pattern_types: {
          type: "array",
          items: { type: "string" },
          description:
            "Specific patterns to check: ['n+1', 'god_object', 'magic_numbers', 'dead_code', 'duplicates']",
        },
      },
      required: ["code"],
    },
    execute: patternDetectorTool,
  },
];
