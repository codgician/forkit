import type { AgentTool } from "@mariozechner/pi-agent-core";
import { Type } from "@mariozechner/pi-ai";
import { $ } from "bun";
import { z } from "zod";
import { Agent } from "./agent.ts";
import type { Run } from "./maintain.ts";
import { Sandbox } from "./sandbox.ts";

/** Decides what may be released. It looks at results only and does not care how they came about. */
export class Gate {
	private reviewer: Agent | undefined;
	private readonly verdicts: string[][] = [];

	constructor(private readonly run: Run) {}

	/** Why `commit` may not go out. Without problems, `image` is the tested image. `reply` is the maintainer's answer to an earlier refusal. */
	async refusal(commit: string, reply?: string): Promise<{ problems: string[]; image?: string }> {
		const { fork, repository } = this.run;
		if (!(await repository.contains(commit, repository.tip))) return { problems: [`The candidate does not build on the upstream tip ${repository.tip}.`] };
		// The token that publishes may write workflows, because upstream's own have to be pushed. Nobody else gets to use that.
		const ci = await repository.changed(commit, ".github/workflows");
		if (ci.length) return { problems: [`The candidate changes CI: ${ci.join(", ")}`] };
		if (commit !== repository.tip) {
			const problems = await this.review(commit, reply);
			if (problems.length) return { problems };
		}
		if (!fork.image) return { problems: await this.check(commit) };

		const image = `${fork.image.name}:${fork.release}-${commit.slice(0, 8)}`;
		const failure = await this.build(commit, image, fork.image.dockerfile);
		if (failure) return { problems: [`The image does not build:\n${failure}`] };
		await using sandbox = await Sandbox.start(image, fork);
		return { problems: await unmet(sandbox, fork.needs), image };
	}

	/** Needs that the files of `commit` do not meet. */
	async check(commit: string): Promise<string[]> {
		await using sandbox = await this.run.machine(commit);
		return await unmet(sandbox, this.run.fork.needs); // not before this may the sandbox go away
	}

	/** Has another model try to prove `commit` wrong. */
	private async review(commit: string, reply: string | undefined): Promise<string[]> {
		const { fork, surroundings } = this.run;
		await using sandbox = await this.run.machine(commit);
		const task = this.reviewer
			? `The maintainer has handed in ${commit}, now checked out on a fresh machine. Go through your earlier points and look at what is new. Their answer:\n\n${reply}`
			: `Review the next release of ${fork.repository}. Take half an hour at most.\n\n${surroundings}\n\n# Needs\n\n${fork.spec}`;
		this.reviewer ??= await Agent.start(this.run, "reviewer", sandbox, [verdict(this.verdicts)]);
		this.verdicts.length = 0;
		await this.reviewer.ask(task, sandbox);
		if (!this.verdicts.length) await this.reviewer.ask("Now call `verdict`.");
		const problems = this.verdicts.at(-1);
		if (!problems) throw new Error("the reviewer gave no verdict");
		return problems;
	}

	/** Builds from the committed files alone. Returns the end of the log if that fails. */
	private async build(commit: string, image: string, dockerfile: string): Promise<string | undefined> {
		const labels = [`org.opencontainers.image.revision=${commit}`, `org.opencontainers.image.source=https://github.com/${process.env.GITHUB_REPOSITORY}`];
		let log: string | undefined;
		// Twice, because a build downloads a lot and one lost connection would cost a day.
		for (let attempt = 1; attempt <= 2; attempt++) {
			const build = await $`git -C ${this.run.repository.directory} archive ${commit} | docker build --load --file ${dockerfile} --tag ${image} ${labels.flatMap((label) => ["--label", label])} -`.quiet().nothrow();
			if (build.exitCode === 0) return undefined;
			log = tail(build.stderr.toString());
		}
		return log;
	}
}

const Result = z.object({ need: z.string(), ok: z.boolean(), detail: z.array(z.string()).default([]) });

/** Runs the fork's check. A need without a result is not met. */
async function unmet(sandbox: Sandbox, needs: string[]): Promise<string[]> {
	const { code, stdout, stderr } = await sandbox.run(["timeout", "-k", "10", "5400", "/forkit/check"]);
	const lines = stdout.split("\n").filter((line) => line.startsWith('{"need"'));
	const results = new Map(lines.map((line) => Result.parse(JSON.parse(line))).map((result) => [result.need, result]));
	return needs.flatMap((need) => {
		const result = results.get(need);
		if (result?.ok) return [];
		return [`${need}: ${result?.detail.join("\n") ?? `no result, /forkit/check exited with ${code}:\n${tail(stderr || stdout)}`}`];
	});
}

function tail(text: string): string {
	return text.trim().split("\n").slice(-40).join("\n").slice(-6000);
}

function verdict(verdicts: string[][]): AgentTool {
	const parameters = Type.Object({
		problems: Type.Array(Type.String(), { description: "What has to change before the release, each with what you did to confirm it. Empty if nothing has to." }),
	});
	const tool: AgentTool<typeof parameters> = {
		name: "verdict",
		label: "verdict",
		description: "Ends the review.",
		parameters,
		async execute(_id, { problems }) {
			verdicts.push(problems);
			return { content: [{ type: "text", text: "Recorded." }], details: undefined, terminate: true };
		},
	};
	return tool;
}
