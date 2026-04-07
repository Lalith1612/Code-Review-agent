/**
 * Dependency Auditor Tool
 * Checks for known vulnerable packages and outdated dependencies
 */

// Known vulnerable packages (simplified — real impl would query OSV/NVD API)
const KNOWN_VULNERABLE = {
  npm: {
    "lodash": { below: "4.17.21", cve: "CVE-2021-23337", severity: "HIGH", description: "Prototype pollution via zipObjectDeep" },
    "axios": { below: "1.6.0", cve: "CVE-2023-45857", severity: "HIGH", description: "CSRF vulnerability" },
    "jsonwebtoken": { below: "9.0.0", cve: "CVE-2022-23529", severity: "HIGH", description: "Remote code execution via malicious JWK" },
    "express": { below: "4.19.2", cve: "CVE-2024-29041", severity: "MEDIUM", description: "Open redirect vulnerability" },
    "node-fetch": { below: "2.6.7", cve: "CVE-2022-0235", severity: "HIGH", description: "Exposure of sensitive information" },
    "minimist": { below: "1.2.6", cve: "CVE-2021-44906", severity: "CRITICAL", description: "Prototype pollution" },
    "moment": { below: "2.29.4", cve: "CVE-2022-24785", severity: "HIGH", description: "Path traversal in locale loading" },
    "semver": { below: "7.5.2", cve: "CVE-2022-25883", severity: "MEDIUM", description: "ReDoS vulnerability" },
    "tough-cookie": { below: "4.1.3", cve: "CVE-2023-26136", severity: "HIGH", description: "Prototype pollution" },
  },
  pip: {
    "Pillow": { below: "10.0.0", cve: "CVE-2023-44271", severity: "HIGH", description: "Uncontrolled resource consumption" },
    "requests": { below: "2.31.0", cve: "CVE-2023-32681", severity: "MEDIUM", description: "Proxy-Authorization header leak" },
    "cryptography": { below: "41.0.0", cve: "CVE-2023-38325", severity: "HIGH", description: "Weak RSA key generation" },
  },
};

export async function dependencyAuditorTool({ dependencies, ecosystem = "npm" }) {
  const vulnerabilities = [];
  const outdated = [];
  const licenseIssues = [];

  const db = KNOWN_VULNERABLE[ecosystem] || {};

  for (const [pkg, versionSpec] of Object.entries(dependencies)) {
    const version = versionSpec.replace(/[\^~>=<]/g, "").split(" ")[0];
    const vulnInfo = db[pkg];

    if (vulnInfo) {
      if (isVersionBelow(version, vulnInfo.below)) {
        vulnerabilities.push({
          package: pkg,
          installedVersion: version,
          fixedVersion: vulnInfo.below,
          cve: vulnInfo.cve,
          severity: vulnInfo.severity,
          description: vulnInfo.description,
          remediation: `Update ${pkg} to >= ${vulnInfo.below}`,
        });
      }
    }

    // Check for very old pinned versions (no caret/tilde)
    if (!versionSpec.startsWith("^") && !versionSpec.startsWith("~") && version) {
      outdated.push({
        package: pkg,
        version,
        note: "Pinned version may be outdated — consider using ^ for patch updates",
      });
    }
  }

  const riskScore = Math.max(
    0,
    100 -
      vulnerabilities.filter((v) => v.severity === "CRITICAL").length * 30 -
      vulnerabilities.filter((v) => v.severity === "HIGH").length * 15 -
      vulnerabilities.filter((v) => v.severity === "MEDIUM").length * 5
  );

  return {
    success: true,
    vulnerabilities,
    outdated,
    licenseIssues,
    summary: {
      total: Object.keys(dependencies).length,
      vulnerable: vulnerabilities.length,
      critical: vulnerabilities.filter((v) => v.severity === "CRITICAL").length,
      high: vulnerabilities.filter((v) => v.severity === "HIGH").length,
    },
    riskScore,
    rating: riskScore >= 90 ? "Safe" : riskScore >= 70 ? "Low Risk" : riskScore >= 40 ? "Medium Risk" : "High Risk",
  };
}

function isVersionBelow(version, threshold) {
  if (!version || !threshold) return false;
  const v = version.split(".").map(Number);
  const t = threshold.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if ((v[i] || 0) < (t[i] || 0)) return true;
    if ((v[i] || 0) > (t[i] || 0)) return false;
  }
  return false;
}
