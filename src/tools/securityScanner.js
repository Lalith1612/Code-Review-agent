/**
 * Security Scanner Tool
 * Detects OWASP Top 10 and common security vulnerabilities
 */

const VULNERABILITY_PATTERNS = [
  // Injection
  {
    id: "SQL_INJECTION",
    severity: "CRITICAL",
    category: "Injection",
    pattern: /(?:query|sql|db\.execute|cursor\.execute)\s*\(\s*[`'"]\s*SELECT.*\+|\.format\(|f['"].*SELECT/gi,
    description: "Potential SQL injection — user input concatenated into SQL query",
    remediation: "Use parameterized queries or prepared statements",
    cwe: "CWE-89",
    owasp: "A03:2021",
  },
  {
    id: "COMMAND_INJECTION",
    severity: "CRITICAL",
    category: "Injection",
    pattern: /(?:exec|spawn|system|popen|subprocess\.run|child_process)\s*\([^)]*\+|eval\s*\([^)]*(?:req\.|request\.|input|param)/gi,
    description: "Potential command injection — user input passed to shell or eval",
    remediation: "Sanitize inputs, use allowlists, avoid shell=True",
    cwe: "CWE-78",
    owasp: "A03:2021",
  },
  // XSS
  {
    id: "XSS_DANGEROUSINNERHTML",
    severity: "HIGH",
    category: "XSS",
    pattern: /\.innerHTML\s*=(?!=)|dangerouslySetInnerHTML\s*=\s*\{/g,
    description: "Potential XSS via innerHTML or dangerouslySetInnerHTML",
    remediation: "Use textContent, or sanitize with DOMPurify before innerHTML",
    cwe: "CWE-79",
    owasp: "A03:2021",
  },
  // Sensitive Data Exposure
  {
    id: "HARDCODED_SECRET",
    severity: "CRITICAL",
    category: "Sensitive Data",
    pattern: /(?:password|secret|api_key|apikey|token|auth)\s*(?:=|:)\s*['"][^'"]{8,}['"]/gi,
    description: "Hardcoded secret/credential detected",
    remediation: "Move to environment variables or a secrets manager",
    cwe: "CWE-798",
    owasp: "A02:2021",
  },
  {
    id: "JWT_NONE_ALG",
    severity: "CRITICAL",
    category: "Authentication",
    pattern: /alg.*none|algorithm.*none|verify.*false/gi,
    description: "JWT 'none' algorithm or disabled verification",
    remediation: "Always verify JWT signatures with a strong algorithm (RS256/ES256)",
    cwe: "CWE-347",
    owasp: "A02:2021",
  },
  // Path Traversal
  {
    id: "PATH_TRAVERSAL",
    severity: "HIGH",
    category: "Path Traversal",
    pattern: /(?:readFile|readFileSync|createReadStream|open)\s*\([^)]*(?:req\.|request\.|params\.|query\.|body\.)/g,
    description: "Potential path traversal — user input used in file operations",
    remediation: "Validate and sanitize file paths; use path.resolve() and verify against allowlist",
    cwe: "CWE-22",
    owasp: "A01:2021",
  },
  // Cryptography
  {
    id: "WEAK_CRYPTO",
    severity: "HIGH",
    category: "Cryptography",
    pattern: /(?:md5|sha1|DES|RC4)\s*\(|createHash\s*\(\s*['"](?:md5|sha1)['"]/gi,
    description: "Weak cryptographic algorithm (MD5/SHA1/DES/RC4)",
    remediation: "Use SHA-256 or better for hashing; AES-256-GCM for encryption",
    cwe: "CWE-327",
    owasp: "A02:2021",
  },
  // Insecure Random
  {
    id: "INSECURE_RANDOM",
    severity: "MEDIUM",
    category: "Cryptography",
    pattern: /Math\.random\s*\(\s*\)(?:[^;]*(?:token|secret|key|auth|session|password))/gi,
    description: "Math.random() used for security-sensitive value",
    remediation: "Use crypto.randomBytes() or crypto.getRandomValues() for cryptographic purposes",
    cwe: "CWE-338",
    owasp: "A02:2021",
  },
  // SSRF
  {
    id: "SSRF_RISK",
    severity: "HIGH",
    category: "SSRF",
    pattern: /(?:fetch|axios|http\.get|request)\s*\([^)]*(?:req\.|request\.|params\.|query\.|body\.)/g,
    description: "Potential SSRF — user-controlled URL passed to HTTP client",
    remediation: "Validate URLs against an allowlist; block internal IP ranges",
    cwe: "CWE-918",
    owasp: "A10:2021",
  },
  // Prototype Pollution
  {
    id: "PROTOTYPE_POLLUTION",
    severity: "HIGH",
    category: "Injection",
    pattern: /\[['"]__proto__['"]\]|\[['"]constructor['"]\]|\[['"]prototype['"]\]/g,
    description: "Potential prototype pollution via dynamic property access",
    remediation: "Validate property names; use Object.create(null) for pure dictionaries",
    cwe: "CWE-1321",
    owasp: "A08:2021",
  },
];

export async function securityScannerTool({ code, scan_depth = "standard" }) {
  const findings = [];
  const lines = code.split("\n");

  for (const vuln of VULNERABILITY_PATTERNS) {
    const matches = [...code.matchAll(vuln.pattern)];

    for (const match of matches) {
      // Find line number
      const beforeMatch = code.slice(0, match.index);
      const lineNumber = beforeMatch.split("\n").length;
      const lineContent = lines[lineNumber - 1]?.trim();

      findings.push({
        id: vuln.id,
        severity: vuln.severity,
        category: vuln.category,
        line: lineNumber,
        snippet: lineContent?.slice(0, 100) + (lineContent?.length > 100 ? "..." : ""),
        description: vuln.description,
        remediation: vuln.remediation,
        cwe: vuln.cwe,
        owasp: vuln.owasp,
      });
    }
  }

  // Deep scan: check for additional patterns
  if (scan_depth === "deep") {
    findings.push(...deepScan(code, lines));
  }

  // Deduplicate by id+line
  const unique = findings.filter(
    (f, i, arr) => arr.findIndex((x) => x.id === f.id && x.line === f.line) === i
  );

  // Sort by severity
  const severityOrder = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
  unique.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  const summary = {
    critical: unique.filter((f) => f.severity === "CRITICAL").length,
    high: unique.filter((f) => f.severity === "HIGH").length,
    medium: unique.filter((f) => f.severity === "MEDIUM").length,
    low: unique.filter((f) => f.severity === "LOW").length,
    total: unique.length,
  };

  const securityScore = Math.max(
    0,
    100 - summary.critical * 25 - summary.high * 10 - summary.medium * 3 - summary.low * 1
  );

  return {
    success: true,
    findings: unique,
    summary,
    securityScore,
    rating:
      securityScore >= 90
        ? "Secure"
        : securityScore >= 70
        ? "Moderate"
        : securityScore >= 40
        ? "Vulnerable"
        : "Critical",
    scannedAt: new Date().toISOString(),
  };
}

function deepScan(code, lines) {
  const findings = [];

  // Check for console.log of sensitive data
  lines.forEach((line, i) => {
    if (/console\.log|console\.debug/.test(line) && /password|secret|token|key/i.test(line)) {
      findings.push({
        id: "SENSITIVE_LOG",
        severity: "MEDIUM",
        category: "Information Disclosure",
        line: i + 1,
        snippet: line.trim().slice(0, 100),
        description: "Sensitive data potentially logged to console",
        remediation: "Remove debug logging in production; use structured logging with redaction",
        cwe: "CWE-532",
        owasp: "A09:2021",
      });
    }
  });

  // Check for missing HTTPS
  if (/http:\/\/(?!localhost|127\.0\.0\.1)/.test(code)) {
    findings.push({
      id: "HTTP_NOT_HTTPS",
      severity: "MEDIUM",
      category: "Transport Security",
      line: 0,
      description: "HTTP used instead of HTTPS for non-localhost URL",
      remediation: "Always use HTTPS for external URLs",
      cwe: "CWE-319",
      owasp: "A02:2021",
    });
  }

  return findings;
}
