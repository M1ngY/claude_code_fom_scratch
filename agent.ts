import "dotenv/config";
import Anthropic from "@anthropic-ai/sdk";
import { toolDefinitions, executeTool } from "./tools.js";


export class Agent {
  private anthropicClient = new Anthropic();

  private anthropicMessages: Anthropic.MessageParam[] = [];

  private totalInputTokens = 0;
  private totalOutputTokens = 0;
  private lastInputTokens = 0;

  private abortController: AbortController | null = null;

  private async chatAnthropic(userMessage: string): Promise<void> {
    this.anthropicMessages.push({ role: "user", content: userMessage });

    while (true) {
      if (this.abortController?.signal.aborted) break;

      const response = await this.anthropicClient.messages.create({
        model: "claude-opus-4-8",
        max_tokens: 4096,
        messages: this.anthropicMessages,
        tools: toolDefinitions,
      });

      this.totalInputTokens += response.usage.input_tokens;
      this.totalOutputTokens += response.usage.output_tokens;
      this.lastInputTokens = response.usage.input_tokens;

      const toolUses: Anthropic.ToolUseBlock[] = [];
      for (const block of response.content) {
        if (block.type === "tool_use") toolUses.push(block);
      }

      this.anthropicMessages.push({ role: "assistant", content: response.content });

      if (toolUses.length === 0) {
        for (const block of response.content) {
          if (block.type === "text") console.log(block.text);
        }

        break;
      }

      const toolResults: Anthropic.ToolResultBlockParam[] = [];
      for (const toolUse of toolUses) {
        if (this.abortController?.signal.aborted) break;

        const input = toolUse.input as Record<string, any>;
        console.log(`\n[tool] ${toolUse.name}(${JSON.stringify(input)})`);

        const result = await executeTool(toolUse.name, input);
        console.log(`[result] ${result.slice(0, 200)}${result.length > 200 ? "..." : ""}`);

        toolResults.push({ type: "tool_result", tool_use_id: toolUse.id, content: result });
      }

      this.anthropicMessages.push({ role: "user", content: toolResults });

    }
  }

  public async chat(userMessage: string): Promise<void> {
    this.abortController = new AbortController();
    try{
      await this.chatAnthropic(userMessage);
    } finally {
      this.abortController = null;
    }
  }

  public abort(): void {
    this.abortController?.abort();
  }
}

const agent = new Agent();
await agent.chat("创建一个文件 hello.txt，内容是 'Hello from my agent'");