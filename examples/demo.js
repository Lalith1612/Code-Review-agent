/**
 * CodeReview Agent — Demo
 * Shows the agent reviewing vulnerable code samples
 */

import { CodeReviewAgent } from "../src/agent.js";

const VULNERABLE_CODE = `
// User authentication endpoint
app.post('/login', async (req, res) => {
  const { username, password } = req.body;
  
  // Check credentials
  const user = await db.query(
    "SELECT * FROM users WHERE username = '" + username + "' AND password = '" + password + "'"
  );
  
  if (user.rows.length > 0) {
    // Create session
    const token = Math.random().toString(36).substring(7);
    
    req.session.token = token;
    req.session.userId = user.rows[0].id;
    
    // Log for debugging
    console.log('User logged in:', username, password, token);
    
    res.json({ success: true, token });
  } else {
    res.status(401).json({ error: 'Invalid credentials' });
  }
});

// Get user data
app.get('/user/:id', async (req, res) => {
  const userId = req.params.id;
  const users = await db.query("SELECT * FROM users WHERE id = " + userId);
  
  const profilePic = readFileSync('./uploads/' + req.query.filename);
  
  res.json({ user: users.rows[0], profilePic: profilePic.toString('base64') });
});
`;

async function runDemo() {
  console.log("🔍 CodeReview Agent — Live Demo");
  console.log("═".repeat(60));
  console.log("Reviewing a vulnerable Node.js authentication endpoint...\n");

  if (!process.env.ANTHROPIC_API_KEY) {
    console.log("⚠️  Set ANTHROPIC_API_KEY to run the live demo\n");
    console.log("Example output (simulated):");
    console.log(SIMULATED_OUTPUT);
    return;
  }

  const agent = new CodeReviewAgent();

  const review = await agent.review(VULNERABLE_CODE, {
    language: "javascript",
    framework: "express",
    description: "User authentication endpoint for a web application",
  });

  console.log(review);

  const metrics = agent.getMetrics();
  console.log("\n" + "═".repeat(60));
  console.log("📊 Session Metrics:");
  console.log(`   Reviews completed: ${metrics.reviewsCompleted}`);
  console.log(`   Tool calls made: ${metrics.toolCallCount}`);
  console.log(`   Performance score: ${metrics.performanceScore.total}/10,000`);
  console.log(`   Grade: ${metrics.performanceScore.grade}`);
}

const SIMULATED_OUTPUT = `
### 🔴 CRITICAL (Fix Immediately)

**SQL Injection (Line 7-8)**
\`\`\`javascript
// VULNERABLE:
"SELECT * FROM users WHERE username = '" + username + "' AND password = '" + password + "'"

// FIXED:
await db.query("SELECT * FROM users WHERE username = $1 AND password = $2", [username, hashedPassword])
\`\`\`
Attack: \`' OR '1'='1\` bypasses authentication entirely. Use parameterized queries. (CWE-89, OWASP A03:2021)

**Password Stored in Plaintext**
Never store or compare plaintext passwords. Use bcrypt/argon2 for hashing.

### 🟠 HIGH

**Insecure Token Generation (Line 12)**
\`Math.random()\` is not cryptographically secure.
Use \`crypto.randomBytes(32).toString('hex')\` instead.

**Path Traversal (Line 26)**
\`req.query.filename\` used directly in file read — attacker can read \`../../../etc/passwd\`
Validate against allowlist and use \`path.resolve()\`.

### 🟡 MEDIUM

**Credential Logging (Line 15)**
Username AND password logged to console — immediate data breach risk.
Remove debug logging in production.

### 📊 Metrics Summary
- Security Score: 12/100
- Performance Score: 75/100  
- Maintainability Score: 60/100
- Overall Grade: F
`;

runDemo().catch(console.error);
