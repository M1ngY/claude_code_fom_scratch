import type Anthropic from "@anthropic-ai/sdk";
import {readFileSync, writeFileSync, existsSync, mkdirSync} from "fs";
import { dirname } from "path";
export type ToolDef = Anthropic.Tool & {deffered?: boolean};
export const toolDefinitions: ToolDef[] = [
    {
        name: "read_file",
        description: "Read the contents of a file. Returns the file content with line numbers.",
        input_schema: {
            type: "object" as const,
            properties: {
                file_path: {
                    type: "string",
                    description: "The path to the file to read.",
                },
            },
            required: ["file_path"],
        },
        name: "write_file",
        description: "Write content to a file. Creates the file if it does not exist, overwrites it if it does.",
        input_schema: {
            type: "object" as const,
            properties: {
                file_path: { type: "string", description: "The path to the file to write." },
                content: { type: "string", description: "The content to write to the file." },
            },
            required: ["file_path", "content"],
        },
    },
];

function readFile(input: {file_path: string}): string {
    try {
        const content = readFileSync(input.file_path, "utf-8");
        const lines = content.split("\n");
        const numbdered = lines
        .map((line, i) => `${String(i + 1).padStart(4, "0")}: ${line}`)
        .join("\n");
        return numbdered;
    } catch (e: any) {
        return `Error reading file: ${e.message}`;
    }
}

function writeFile(input: { file_path: string; content: string }): string {
  try {
    const dir = dirname(input.file_path);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(input.file_path, input.content);
    return `Successfully wrote to ${input.file_path}`;
  } catch (e: any) {
    return `Error writing file: ${e.message}`;
  }
}

const MAX_RESULT_CHARS = 50000;

function truncateResult(result: string): string {
    if (result.length < MAX_RESULT_CHARS) return result;
    const keepEach = Math.floor( (MAX_RESULT_CHARS - 60) / 2 );
    return (
        result.slice(0, keepEach) +
        "\n\n[... truncated " + (result.length - keepEach * 2) + " chars ...]\n\n" +
        result.slice(-keepEach)
    )
}

export async function executeTool(
    name: string,
    input: Record<string, any>
): Promise<string> {
    let result: string;
    switch (name) {
        case "read_file":
            result = readFile(input as { file_path: string });
            break;
        case "write_file":
            result = writeFile(input as { file_path: string; content: string });
            break;
        default:
            return `Unknown tool: ${name}`;
  }
  return truncateResult(result);
}


