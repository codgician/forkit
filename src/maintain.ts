import { availableParallelism } from "node:os";
import { join } from "node:path";
import { $ } from "bun";
import { Agent, Budget, OutOfBudget } from "./agent.ts";
import type { Fork, Settings } from "./config.ts";
import { Gate } from "./gate.ts";
import { Repository } from "./repository.ts";
import { MEMORY, Sandbox } from "./sandbox.ts";

/** What the agents and the gate have in common. */
export interface Run {
	fork: Fork;
	settings: Settings;
	repository: Repository;
	budget: Budget;
	/** Directory for what the run leaves behind. */
	work: string;
	/** POLICY.md */
	instructions: string;
	/** Tells an agent where it is. */
	surroundings: string;
	/** A fresh machine with `commit` checked out. */
	machine(commit: string): Promise<Sandbox>;
}

/** What `publish` needs. Without `commit` only the mirror moves. */
export interface Release {
	tip: string;
	released?: string;
	commit?: string;
	image?: string;
}

export interface Outcome extends Release {
	/** Why there is no new release. */
	problems: string[];
	/** The maintainer's last words, for the owner. */
	report: string;
	usd: number;
	daysBehind: number;
}

/** Prepares the next release of a fork. An agent decides how, the gate decides whether it may go out. */
export async function maintain(root: string, fork: Fork, settings: Settings, work: string): Promise<Outcome> {
	await $`rm -rf ${work} && mkdir -p ${join(work, "transcripts")}`;
	const repository = await Repository.fetch(fork, settings, join(work, "repository"));
	const { tip, released } = repository;
	const budget = new Budget(settings.usd_per_run);
	const outcome: Outcome = { tip, released, problems: [], report: "", usd: 0, daysBehind: 0 };
	if (!fork.release) return outcome;

	const workshop = `forkit-${fork.name}`;
	await repository.checkout(tip);
	await $`docker build --quiet --pull --load --build-context upstream=${repository.directory} --tag ${workshop} ${fork.directory}`.quiet();
	const run: Run = {
		fork,
		settings,
		repository,
		budget,
		work,
		instructions: await Bun.file(join(root, "POLICY.md")).text(),
		surroundings: `/work is a clone of it with \`candidate\` checked out. \`upstream/${fork.upstream.branch}\` is the upstream tip, ${tip}, and \`fork/${fork.release}\` is what the owner runs today. You are root on a throwaway machine with ${availableParallelism()} processors, ${MEMORY} GB of memory and network access, set up by /forkit/Dockerfile. /forkit/check tests the tree that it is started in against every need.`,
		async machine(commit) {
			await repository.checkout(commit);
			return Sandbox.start(workshop, fork, repository.directory);
		},
	};
	const gate = new Gate(run);

	// Nothing new upstream, but the needs or their checks may have changed.
	if (released && (await repository.contains(released, tip))) {
		const problems = await gate.check(released);
		if (!problems.length) return outcome;
		console.log(`the release ${released} no longer passes\n${problems.join("\n")}`);
	}

	await using sandbox = await run.machine(tip);
	const maintainer = await Agent.start(run, "maintainer", sandbox);
	try {
		let refused: string | undefined;
		let task = firstTask(run);
		while (true) {
			outcome.report = await maintainer.ask(task);
			const commit = await repository.take(sandbox);
			await sandbox.suspend();
			const { problems, image } = await gate.refusal(commit, outcome.report);
			outcome.problems = problems;
			console.log(`${commit}: ${problems.length ? `refused\n${problems.join("\n")}` : "accepted"}`);
			if (!problems.length) return Object.assign(outcome, { commit, image });
			// The same commit once more: the agents cannot agree, or the maintainer has given up.
			if (commit === refused) return outcome;
			refused = commit;
			await sandbox.resume();
			task = `${commit} is refused:\n\n${problems.join("\n\n")}\n\nFind the causes and fix them on \`candidate\`. If the reviewer is wrong about something, leave it as it is and say why. They read your last message.`;
		}
	} catch (error) {
		if (!(error instanceof OutOfBudget)) throw error;
		outcome.problems.push(error.message);
		return outcome;
	} finally {
		outcome.usd = budget.spent;
		outcome.daysBehind = await repository.daysBehind();
	}
}

function firstTask({ fork, surroundings }: Run): string {
	const goesOut = fork.image ? `inside the image that is what goes out. It is built from \`${fork.image.dockerfile}\` in the candidate, which you cannot do here` : "on a fresh copy";
	return `Bring ${fork.repository} up to date.

${surroundings} \`candidate\` starts at the upstream tip. Leave the next release on it, committed.

When you stop, a reviewer tries to prove the candidate wrong, and /forkit/check runs ${goesOut}. What they find comes back to you. Your last message goes to the owner: in a few lines, what changes for them.

# Needs

${fork.spec}`;
}
