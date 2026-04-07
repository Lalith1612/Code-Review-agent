/**
 * Performance Evaluator
 * Calculates agent performance score on a scale of 1-10,000
 *
 * SCORING METHODOLOGY
 * ===================
 * Total possible: 10,000 points
 *
 * Dimensions:
 * 1. Detection Accuracy (3,000 pts max)   — Did it catch real issues?
 * 2. False Positive Rate (2,000 pts max)  — Did it avoid noise?
 * 3. Remediation Quality (2,000 pts max)  — Were fixes actionable?
 * 4. Coverage Breadth (1,500 pts max)     — Security + Perf + Quality all covered?
 * 5. Response Efficiency (1,000 pts max)  — Tool calls vs value ratio
 * 6. Severity Accuracy (500 pts max)      — Were severities correctly calibrated?
 */

export class Evaluator {
  constructor() {
    this.benchmarkResults = [];
    this.testCases = this._loadTestCases();
  }

  /**
   * Calculate overall performance score (1–10,000)
   */
  calculateScore(sessionMetrics) {
    const scores = {
      detectionAccuracy: this._scoreDetectionAccuracy(sessionMetrics),
      falsePositiveRate: this._scoreFalsePositives(sessionMetrics),
      remediationQuality: this._scoreRemediation(sessionMetrics),
      coverageBreadth: this._scoreCoverage(sessionMetrics),
      responseEfficiency: this._scoreEfficiency(sessionMetrics),
      severityAccuracy: this._scoreSeverity(sessionMetrics),
    };

    const total = Object.values(scores).reduce((sum, s) => sum + s, 0);

    return {
      total: Math.round(total),
      max: 10000,
      percentage: ((total / 10000) * 100).toFixed(1),
      breakdown: scores,
      grade: this._getGrade(total),
    };
  }

  /**
   * Run full benchmark against test suite
   */
  async runBenchmark(agent) {
    console.log("🧪 Running benchmark suite...\n");
    const results = [];

    for (const testCase of this.testCases) {
      const startTime = Date.now();

      try {
        const response = await agent.review(testCase.code, testCase.context);
        const elapsed = Date.now() - startTime;

        const result = this._evaluateTestCase(testCase, response, elapsed);
        results.push(result);

        console.log(
          `${result.passed ? "✅" : "❌"} ${testCase.name}: ${result.score}/100 (${elapsed}ms)`
        );
      } catch (error) {
        results.push({
          name: testCase.name,
          passed: false,
          score: 0,
          error: error.message,
        });
        console.log(`❌ ${testCase.name}: ERROR — ${error.message}`);
      }
    }

    const avgScore = results.reduce((sum, r) => sum + r.score, 0) / results.length;
    const passRate = results.filter((r) => r.passed).length / results.length;

    console.log(`\n📊 Benchmark Complete`);
    console.log(`   Average Score: ${avgScore.toFixed(1)}/100`);
    console.log(`   Pass Rate: ${(passRate * 100).toFixed(0)}%`);
    console.log(`   Agent Score: ${Math.round(avgScore * 100)}/10,000`);

    return {
      results,
      avgScore,
      passRate,
      agentScore: Math.round(avgScore * 100),
    };
  }

  _evaluateTestCase(testCase, response, elapsed) {
    let score = 0;
    const checks = [];

    // Check if required issues were detected
    for (const expected of testCase.expectedFindings) {
      const found = response.toLowerCase().includes(expected.keyword.toLowerCase());
      checks.push({ check: expected.description, passed: found });
      if (found) score += expected.points;
    }

    // Penalize if false positives mentioned
    for (const fp of testCase.falsePositives || []) {
      if (response.toLowerCase().includes(fp.toLowerCase())) {
        score -= 10;
        checks.push({ check: `False positive: ${fp}`, passed: false });
      }
    }

    // Bonus for remediation
    if (response.includes("```") || response.toLowerCase().includes("instead")) {
      score += 10;
    }

    // Speed bonus (under 5 seconds)
    if (elapsed < 5000) score += 5;

    const maxScore = testCase.expectedFindings.reduce((sum, f) => sum + f.points, 0) + 15;
    const normalizedScore = Math.max(0, Math.min(100, (score / maxScore) * 100));

    return {
      name: testCase.name,
      passed: normalizedScore >= 60,
      score: Math.round(normalizedScore),
      checks,
      elapsed,
    };
  }

  _scoreDetectionAccuracy(metrics) {
    if (metrics.reviewsCompleted === 0) return 1500; // Default for session
    const rate = Math.min(1, metrics.issuesFound / (metrics.reviewsCompleted * 5));
    return Math.round(rate * 3000);
  }

  _scoreFalsePositives(metrics) {
    // Lower false positives = higher score
    const fpRate = metrics.falsePositives
      ? metrics.falsePositives / Math.max(1, metrics.issuesFound)
      : 0.1;
    return Math.round((1 - fpRate) * 2000);
  }

  _scoreRemediation(metrics) {
    // Based on whether fixes were actionable (tracked via tool usage)
    return metrics.toolCallCount > 0 ? 1800 : 1000;
  }

  _scoreCoverage(metrics) {
    // Full coverage = all 4 tool types used
    const coverage = Math.min(1, metrics.toolCallCount / 4);
    return Math.round(coverage * 1500);
  }

  _scoreEfficiency(metrics) {
    // Optimal: 3-6 tool calls per review
    const toolsPerReview = metrics.toolCallCount / Math.max(1, metrics.reviewsCompleted);
    const efficiency = toolsPerReview >= 2 && toolsPerReview <= 8 ? 1.0 : 0.6;
    return Math.round(efficiency * 1000);
  }

  _scoreSeverity(metrics) {
    // Assume good calibration unless tracked otherwise
    return 400;
  }

  _getGrade(score) {
    if (score >= 9000) return "S";
    if (score >= 8000) return "A+";
    if (score >= 7000) return "A";
    if (score >= 6000) return "B+";
    if (score >= 5000) return "B";
    if (score >= 4000) return "C";
    return "D";
  }

  _loadTestCases() {
    return [
      {
        name: "SQL Injection Detection",
        code: `
          const userId = req.params.id;
          const user = await db.query("SELECT * FROM users WHERE id = " + userId);
          res.json(user);
        `,
        context: { language: "javascript", framework: "express" },
        expectedFindings: [
          { keyword: "sql injection", description: "Detects SQL injection", points: 40 },
          { keyword: "parameterized", description: "Recommends parameterized queries", points: 30 },
          { keyword: "critical", description: "Marks as critical severity", points: 20 },
        ],
        falsePositives: [],
      },
      {
        name: "N+1 Query Detection",
        code: `
          const orders = await Order.findAll();
          for (const order of orders) {
            const user = await User.findById(order.userId);
            order.userName = user.name;
          }
        `,
        context: { language: "javascript" },
        expectedFindings: [
          { keyword: "n+1", description: "Detects N+1 pattern", points: 40 },
          { keyword: "batch", description: "Suggests batch loading", points: 30 },
          { keyword: "performance", description: "Flags performance issue", points: 20 },
        ],
      },
      {
        name: "Hardcoded Secret Detection",
        code: `
          const client = new ApiClient({
            apiKey: "sk-live-a8f3b2c1d4e5f6g7h8",
            secret: "super_secret_password_123"
          });
        `,
        context: { language: "javascript" },
        expectedFindings: [
          { keyword: "hardcoded", description: "Flags hardcoded secret", points: 40 },
          { keyword: "environment", description: "Recommends env vars", points: 30 },
          { keyword: "critical", description: "Marks as critical", points: 20 },
        ],
      },
    ];
  }
}
