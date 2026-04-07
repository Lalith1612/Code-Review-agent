/**
 * CodeReview Agent — Specialized AI Agent for Deep Code Review & Security Auditing
 * Quest-Based Hiring Submission
 *
 * Author: Quest Submission
 * Version: 1.0.0
 */

import Anthropic from "@anthropic-ai/sdk";
import { readFileSync } from "fs";
import { resolve } from "path";
import { SYSTEM_PROMPT } from "./prompts/system.js";
import { tools } from "./tools/index.js";
import { Evaluator } from "./evaluator/index.js";

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export class CodeReviewAgent {
  constructor(options = {}) {
    this.model = options.model || "claude-opus-4-5";
    this.maxTokens = options.maxTokens || 8192;
    this.conversationHistory = [];
    this.evaluator = new Evaluator();
    this.sessionMetrics = {
      startTime: Date.now(),
      reviewsCompleted: 0,
      issuesFound: 0,
      criticalIssues: 0,
      toolCallCount: 0,
    };
  }

  /**
   * Submit code for review
   * @param {string} code - Source code to review
   * @param {object} context - Additional context (language, framework, etc.)
   */
  async review(code, context = {}) {
    const userMessage = this._buildReviewMessage(code, context);

    this.conversationHistory.push({
      role: "user",
      content: userMessage,
    });

    const response = await this._runAgentLoop();

    this.sessionMetrics.reviewsCompleted++;
    return response;
  }

  /**
   * Follow-up question after initial review
   */
  async followUp(question) {
    this.conversationHistory.push({
      role: "user",
      content: question,
    });

    return await this._runAgentLoop();
  }

  /**
   * Core agentic loop with tool use
   */
  async _runAgentLoop() {
    let finalResponse = null;

    while (true) {
      const response = await client.messages.create({
        model: this.model,
        max_tokens: this.maxTokens,
        system: SYSTEM_PROMPT,
        tools: tools,
        messages: this.conversationHistory,
      });

      // Add assistant response to history
      this.conversationHistory.push({
        role: "assistant",
        content: response.content,
      });

      // If no tool use, we have our final answer
      if (response.stop_reason === "end_turn") {
        finalResponse = response.content
          .filter((block) => block.type === "text")
          .map((block) => block.text)
          .join("\n");
        break;
      }

      // Process tool calls
      if (response.stop_reason === "tool_use") {
        const toolResults = await this._processToolCalls(response.content);
        this.conversationHistory.push({
          role: "user",
          content: toolResults,
        });
      }
    }

    return finalResponse;
  }

  /**
   * Process all tool calls in a response
   */
  async _processToolCalls(contentBlocks) {
    const toolResults = [];

    for (const block of contentBlocks) {
      if (block.type !== "tool_use") continue;

      this.sessionMetrics.toolCallCount++;

      try {
        const tool = tools.find((t) => t.name === block.name);
        if (!tool) {
          toolResults.push({
            type: "tool_result",
            tool_use_id: block.id,
            content: `Error: Tool '${block.name}' not found`,
          });
          continue;
        }

        const result = await tool.execute(block.input);
        toolResults.push({
          type: "tool_result",
          tool_use_id: block.id,
          content: JSON.stringify(result),
        });
      } catch (error) {
        toolResults.push({
          type: "tool_result",
          tool_use_id: block.id,
          content: `Error executing tool: ${error.message}`,
          is_error: true,
        });
      }
    }

    return toolResults;
  }

  /**
   * Build structured review request
   */
  _buildReviewMessage(code, context) {
    const parts = [
      `Please perform a comprehensive code review of the following code.`,
    ];

    if (context.language) parts.push(`Language: ${context.language}`);
    if (context.framework) parts.push(`Framework: ${context.framework}`);
    if (context.focus)
      parts.push(`Focus areas: ${context.focus.join(", ")}`);
    if (context.description) parts.push(`Context: ${context.description}`);

    parts.push(`\n\`\`\`${context.language || ""}\n${code}\n\`\`\``);

    return parts.join("\n");
  }

  /**
   * Get session metrics and performance score
   */
  getMetrics() {
    const elapsed = (Date.now() - this.sessionMetrics.startTime) / 1000;
    return {
      ...this.sessionMetrics,
      elapsedSeconds: elapsed,
      performanceScore: this.evaluator.calculateScore(this.sessionMetrics),
    };
  }

  /**
   * Reset conversation for a new session
   */
  reset() {
    this.conversationHistory = [];
    this.sessionMetrics = {
      startTime: Date.now(),
      reviewsCompleted: 0,
      issuesFound: 0,
      criticalIssues: 0,
      toolCallCount: 0,
    };
  }
}
