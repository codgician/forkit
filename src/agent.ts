import { appendFile } from "node:fs/promises";
import { join } from "node:path";
import { Agent as Loop, type AgentTool } from "@earendil-works/pi-agent-core";
import type { Api, AssistantMessage, Model } from "@earendil-works/pi-ai";
import { streamSimple } from "@earendil-works/pi-ai/compat";
import { num, obj, opt, str } from "@earendil-works/pi-schema";
import { z } from "zod";
import type { Run } from "./maintain.ts";
import type { Sandbox } from "./sandbox.ts";

/** What the agents of a run may spend together. */
export class Budget {
	spent = 0;
	constructor(readonly usd: number) {}
}

export class OutOfBudget extends Error {}

/** A model with a shell in a sandbox. It remembers earlier questions. */
export class Agent {
	private constructor(
		private readonly loop: Loop,
		private readonly budget: Budget,
		private readonly shell: { sandbox: Sandbox },
	) {}

	static async start({ settings, budget, instructions, work }: Run, role: "maintainer" | "reviewer", sandbox: Sandbox, tools: AgentTool[] = []): Promise<Agent> {
		const { model, effort } = settings[role];
		const key = process.env.GATEWAY_API_KEY;
		if (!key) throw new Error("GATEWAY_API_KEY is not set");
		const shell = { sandbox };
		const loop = new Loop({
			initialState: {
				systemPrompt: instructions,
				model: await describe(settings.gateway, key, model),
				thinkingLevel: effort,
				tools: [bash(shell), ...tools],
			},
			streamFn: streamSimple,
			getApiKey: () => key,
			sessionId: crypto.randomUUID(),
		});
		loop.subscribe(async (event) => {
			if (event.type !== "message_end") return;
			await appendFile(join(work, "transcripts", `${role}.jsonl`), `${JSON.stringify(event.message)}\n`);
			if (event.message.role !== "assistant") return;
			budget.spent += event.message.usage.cost.total;
			if (budget.spent >= budget.usd) loop.abort();
		});
		return new Agent(loop, budget, shell);
	}

	/** Lets the model work until it stops by itself, and returns its last words. */
	async ask(question: string, sandbox = this.shell.sandbox): Promise<string> {
		this.shell.sandbox = sandbox;
		await this.loop.prompt(question);
		// The gateway may be away for a moment, for example while it moves to a new release.
		for (let attempt = 1; this.last.stopReason === "error" && attempt <= 5; attempt++) {
			await Bun.sleep(attempt * 30_000);
			this.loop.state.messages = this.loop.state.messages.slice(0, -1);
			await this.loop.continue();
		}
		if (this.budget.spent >= this.budget.usd) throw new OutOfBudget(`The budget of $${this.budget.usd} ran out.`);
		if (this.last.stopReason === "error") throw new Error(`${this.loop.state.model.id}: ${this.last.errorMessage}`);
		return this.last.content.map((part) => (part.type === "text" ? part.text : "")).join("").trim();
	}

	private get last(): AssistantMessage {
		const message = this.loop.state.messages.findLast((message) => message.role === "assistant");
		if (!message) throw new Error(`${this.loop.state.model.id} did not answer`);
		return message;
	}
}

const APIS: [endpoint: string, api: Api, path: string][] = [
	["/v1/responses", "openai-responses", "/v1"],
	["/v1/messages", "anthropic-messages", ""],
	["/v1/chat/completions", "openai-completions", "/v1"],
];

const ModelGroups = z.object({
	data: z.array(
		z.object({
			supported_endpoints: z.array(z.string()),
			supports_reasoning: z.boolean(),
			/** Older models have none: they take a number of tokens to think with. */
			supported_reasoning_efforts: z.array(z.string()).nullish(),
			max_input_tokens: z.number(),
			max_output_tokens: z.number(),
			input_cost_per_token: z.number(),
			output_cost_per_token: z.number(),
			deployment_pricing: z.array(
				z.object({ costs: z.object({ cache_read_input_token_cost: z.number().nullish(), cache_creation_input_token_cost: z.number().nullish() }) }),
			),
		}),
	),
});

/** Asks the gateway, so that a new model takes nothing but its name in forkit.toml. */
async function describe(gateway: string, key: string, id: string): Promise<Model<Api>> {
	const response = await fetch(`${gateway}/model_group/info?${new URLSearchParams({ model_group: id })}`, { headers: { authorization: `Bearer ${key}` } });
	if (!response.ok) throw new Error(`${gateway} answered ${response.status} when asked about ${id}`);
	const [info] = ModelGroups.parse(await response.json()).data;
	const [, api, path] = APIS.find(([endpoint]) => info?.supported_endpoints.includes(endpoint)) ?? [];
	if (!info || !api) throw new Error(`${gateway} has no chat model ${id}`);
	const { input_cost_per_token: input, output_cost_per_token: output } = info;
	// A group can have several providers. Count with the most expensive one.
	const highest = (kind: "cache_read_input_token_cost" | "cache_creation_input_token_cost") => Math.max(...info.deployment_pricing.map(({ costs }) => costs[kind] ?? input)) * 1e6;
	return {
		id,
		name: id,
		api,
		provider: "gateway",
		baseUrl: gateway + path,
		reasoning: info.supports_reasoning,
		// Without this, a Claude model that pi-ai does not list gets a number of tokens instead of the effort.
		...(api === "anthropic-messages" && { compat: { forceAdaptiveThinking: Boolean(info.supported_reasoning_efforts) } }),
		input: ["text"],
		cost: {
			input: input * 1e6,
			output: output * 1e6,
			cacheRead: highest("cache_read_input_token_cost"),
			cacheWrite: highest("cache_creation_input_token_cost"),
		},
		contextWindow: info.max_input_tokens,
		maxTokens: info.max_output_tokens,
	};
}

/** Writes to a file first: the model sees at most 50 kB, and background processes cannot hold the call open. */
const SCRIPT = `
timeout -k 10 "$2" bash -c "$1" > "$3" 2>&1; code=$?
size=$(wc -c < "$3")
if [ "$size" -gt 50000 ]; then
	head -c 10000 "$3"; printf '\\n[... %s bytes in all, see %s ...]\\n' "$size" "$3"; tail -c 40000 "$3"
else
	cat "$3"
fi
exit $code`;

function bash(shell: { sandbox: Sandbox }): AgentTool {
	const parameters = obj({
		command: str(),
		timeout: opt(num({ description: "Seconds, 900 by default" })),
	});
	const tool: AgentTool<typeof parameters> = {
		name: "bash",
		label: "bash",
		description: "Runs a bash command in /work. Returns its output and, unless it is 0, the exit code (124: timed out).",
		parameters,
		async execute(_id, { command, timeout = 900 }, signal) {
			const file = `/tmp/output-${crypto.randomUUID().slice(0, 8)}`;
			const { code, stdout, stderr } = await shell.sandbox.run(["sh", "-c", SCRIPT, "sh", command, `${timeout}`, file], signal);
			const text = [stdout + stderr, code ? `[exit code ${code}]` : ""].filter(Boolean).join("\n");
			return { content: [{ type: "text", text: text || "[no output]" }], details: undefined };
		},
	};
	return tool;
}
