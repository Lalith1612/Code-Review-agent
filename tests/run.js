/**
 * CodeReview Agent — Test Suite
 * Tests all tools with known-vulnerable code samples
 */

import { securityScannerTool } from "../src/tools/securityScanner.js";
import { complexityAnalyzerTool } from "../src/tools/complexityAnalyzer.js";
import { dependencyAuditorTool } from "../src/tools/dependencyAuditor.js";
import { patternDetectorTool } from "../src/tools/patternDetector.js";

let passed = 0;
let failed = 0;

function assert(condition, testName, details = "") {
  if (condition) {
    console.log(`  ✅ ${testName}`);
    passed++;
  } else {
    console.log(`  ❌ ${testName}${details ? ": " + details : ""}`);
    failed++;
  }
}

async function testSecurityScanner() {
  console.log("\n🔐 Security Scanner Tests");

  // SQL Injection
  const sqlCode = `const user = await db.query("SELECT * FROM users WHERE id = " + userId);`;
  const result1 = await securityScannerTool({ code: sqlCode });
  assert(result1.success, "Returns success");
  assert(
    result1.findings.some((f) => f.id === "SQL_INJECTION"),
    "Detects SQL injection"
  );
  assert(
    result1.findings.find((f) => f.id === "SQL_INJECTION")?.severity === "CRITICAL",
    "SQL injection marked CRITICAL"
  );

  // Hardcoded secret
  const secretCode = `const apiKey = "sk-live-abc123def456ghi789";`;
  const result2 = await securityScannerTool({ code: secretCode });
  assert(
    result2.findings.some((f) => f.id === "HARDCODED_SECRET"),
    "Detects hardcoded secret"
  );

  // XSS
  const xssCode = `element.innerHTML = userInput;`;
  const result3 = await securityScannerTool({ code: xssCode });
  assert(
    result3.findings.some((f) => f.id === "XSS_DANGEROUSINNERHTML"),
    "Detects innerHTML XSS"
  );

  // Clean code (no false positives)
  const cleanCode = `
    const userId = parseInt(req.params.id, 10);
    if (isNaN(userId)) return res.status(400).json({ error: 'Invalid ID' });
    const user = await db.query("SELECT id, name FROM users WHERE id = $1", [userId]);
  `;
  const result4 = await securityScannerTool({ code: cleanCode });
  assert(
    result4.findings.filter((f) => f.severity === "CRITICAL").length === 0,
    "No false positives on clean code"
  );
}

async function testComplexityAnalyzer() {
  console.log("\n🧮 Complexity Analyzer Tests");

  // Simple function
  const simpleCode = `function add(a, b) { return a + b; }`;
  const result1 = await complexityAnalyzerTool({ code: simpleCode });
  assert(result1.success, "Returns success");
  assert(result1.metrics.cyclomaticComplexity < 5, "Simple code has low cyclomatic complexity");

  // Complex function
  const complexCode = `
    function processUser(user) {
      if (user.active) {
        if (user.role === 'admin') {
          if (user.permissions.includes('write')) {
            for (const resource of user.resources) {
              if (resource.locked) {
                while (resource.retries > 0) {
                  try {
                    if (resource.type === 'file') {
                      // process
                    } else if (resource.type === 'db') {
                      // process
                    }
                  } catch (e) {
                    resource.retries--;
                  }
                }
              }
            }
          }
        }
      }
    }
  `;
  const result2 = await complexityAnalyzerTool({ code: complexCode });
  assert(result2.metrics.cyclomaticComplexity > 5, "Complex code has high cyclomatic complexity");
  assert(result2.metrics.nestingDepth > 3, "Detects deep nesting");
}

async function testDependencyAuditor() {
  console.log("\n📦 Dependency Auditor Tests");

  // Vulnerable dependencies
  const deps = {
    lodash: "4.17.10",
    express: "4.18.0",
    moment: "2.29.1",
  };
  const result1 = await dependencyAuditorTool({ dependencies: deps, ecosystem: "npm" });
  assert(result1.success, "Returns success");
  assert(
    result1.vulnerabilities.some((v) => v.package === "lodash"),
    "Detects vulnerable lodash"
  );
  assert(
    result1.vulnerabilities.some((v) => v.package === "moment"),
    "Detects vulnerable moment"
  );

  // Safe dependencies
  const safeDeps = { lodash: "4.17.21", express: "4.19.2" };
  const result2 = await dependencyAuditorTool({ dependencies: safeDeps, ecosystem: "npm" });
  assert(result2.vulnerabilities.length === 0, "No false positives on updated packages");
}

async function testPatternDetector() {
  console.log("\n🔎 Pattern Detector Tests");

  // N+1 query
  const n1Code = `
    const orders = await Order.findAll();
    for (const order of orders) {
      const user = await User.findById(order.userId);
    }
  `;
  const result1 = await patternDetectorTool({ code: n1Code, pattern_types: ["n+1"] });
  assert(result1.success, "Returns success");
  assert(
    result1.findings.some((f) => f.pattern === "N+1_QUERY"),
    "Detects N+1 query pattern"
  );

  // Dead code
  const deadCode = `
    function foo() {
      return 42;
      console.log("never reached");
    }
  `;
  const result2 = await patternDetectorTool({ code: deadCode, pattern_types: ["dead_code"] });
  assert(
    result2.findings.some((f) => f.pattern === "DEAD_CODE"),
    "Detects dead code after return"
  );
}

// Main test runner
async function runTests() {
  console.log("🧪 CodeReview Agent — Test Suite");
  console.log("═".repeat(50));

  try {
    await testSecurityScanner();
    await testComplexityAnalyzer();
    await testDependencyAuditor();
    await testPatternDetector();
  } catch (error) {
    console.error("Test runner error:", error);
    failed++;
  }

  console.log("\n" + "═".repeat(50));
  console.log(`Results: ${passed} passed, ${failed} failed`);
  console.log(`Pass rate: ${((passed / (passed + failed)) * 100).toFixed(0)}%`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
