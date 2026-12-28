import { appendFile } from "node:fs/promises";
import { join } from "node:path";
import { $ } from "bun";
import { loadFork, loadSettings } from "./config.ts";
import { maintain, type Outcome } from "./maintain.ts";
import { publish } from "./publish.ts";

const [command, name] = process.argv.slice(2);
if (!name || (command !== "maintain" && command !== "publish")) {
	console.error("usage: bun src/main.ts maintain|publish <fork>");
	process.exit(2);
}

const root = process.cwd();
const work = join(root, "work", name);
const file = Bun.file(join(work, "outcome.json"));

try {
	const fork = await loadFork(root, name);
	if (command === "maintain") {
		const settings = await loadSettings(root);
		const outcome = await maintain(root, fork, settings, work);
		await Bun.write(file, JSON.stringify(outcome));
		const summary = `# ${fork.repository}\n\n${headline(outcome)}\n\n${[...outcome.problems, outcome.report].filter(Boolean).join("\n\n")}\n`;
		console.log(summary);
		if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, summary);
		// Upstream moves on every day, and a bad day is not worth a message to the owner. A release that is
		// not behind fails only because of something that they changed.
		const waits = outcome.daysBehind > 0 && outcome.daysBehind <= settings.patience_days;
		if (outcome.problems.length && !waits) process.exitCode = 1;
	} else {
		await publish(fork, await file.json(), join(work, "repository"));
	}
} catch (error) {
	if (error instanceof $.ShellError) console.error(error.stderr.toString());
	throw error;
}

function headline({ tip, commit, problems, usd, daysBehind }: Outcome): string {
	if (commit) return `Next release: ${commit} on upstream ${tip}, for $${usd.toFixed(2)}.`;
	if (!problems.length) return `Up to date with upstream ${tip}.`;
	return `No new release after $${usd.toFixed(2)}. The last one stays, ${daysBehind.toFixed(1)} days behind upstream.`;
}
