import { join } from "node:path";
import { $ } from "bun";
import type { Fork, Settings } from "./config.ts";
import type { Sandbox } from "./sandbox.ts";

/**
 * The clone that forkit itself works with. Agents get a copy of it and hand back
 * commits, so git never runs here with their configuration or hooks.
 */
export class Repository {
	private constructor(
		readonly directory: string,
		/** The upstream commit that this run is about. */
		readonly tip: string,
		/** Today's release, if there is one. */
		readonly released: string | undefined,
	) {}

	static async fetch(fork: Fork, settings: Settings, directory: string): Promise<Repository> {
		await $`git init --quiet ${directory}`;
		const run = (...args: string[]) => git(directory, args);
		await run("config", "user.name", settings.author.name);
		await run("config", "user.email", settings.author.email);
		const fetch = async (remote: string, url: string, branch: string) => {
			await run("remote", "add", remote, url);
			if (!(await run("ls-remote", "--heads", remote, `refs/heads/${branch}`))) return undefined;
			await run("fetch", "--quiet", "--no-tags", remote, `+refs/heads/${branch}:refs/remotes/${remote}/${branch}`);
			return run("rev-parse", `refs/remotes/${remote}/${branch}`);
		};
		const tip = await fetch("upstream", fork.upstream.url, fork.upstream.branch);
		if (!tip) throw new Error(`${fork.upstream.url} has no branch ${fork.upstream.branch}`);
		return new Repository(directory, tip, fork.release && (await fetch("fork", `https://github.com/${fork.repository}.git`, fork.release)));
	}

	/** Checks out `commit` as the branch `candidate`. */
	async checkout(commit: string): Promise<void> {
		await git(this.directory, ["checkout", "--quiet", "--force", "-B", "candidate", commit]);
		await git(this.directory, ["clean", "--quiet", "-ffdx"]);
	}

	/** Copies what an agent left on its branch `candidate` into this clone. */
	async take(sandbox: Sandbox): Promise<string> {
		const { stdout, stderr } = await sandbox.run(["git", "-C", "/work", "rev-parse", "--verify", "refs/heads/candidate^{commit}"]);
		const commit = stdout.trim();
		if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error(`the agent left no branch \`candidate\`: ${stderr}`);
		if (!(await this.test("cat-file", "-e", commit))) {
			const bundle = await sandbox.run(["git", "-C", "/work", "bundle", "create", "--quiet", "/tmp/candidate.bundle", "refs/heads/candidate", "--not", this.tip, ...(this.released ? [this.released] : [])]);
			if (bundle.code) throw new Error(`the agent's commits cannot be read: ${bundle.stderr}`);
			const file = join(this.directory, ".git/candidate.bundle");
			await $`docker cp ${sandbox.id}:/tmp/candidate.bundle ${file}`.quiet();
			await git(this.directory, ["fetch", "--quiet", "--no-tags", file, "+refs/heads/candidate:refs/forkit/candidate"]);
		}
		return commit;
	}

	/** Whether `commit` builds on `ancestor`. */
	contains(commit: string, ancestor: string): Promise<boolean> {
		return this.test("merge-base", "--is-ancestor", ancestor, commit);
	}

	/** Files under `path` in which `commit` differs from upstream. */
	async changed(commit: string, path: string): Promise<string[]> {
		return (await git(this.directory, ["diff", "--name-only", this.tip, commit, "--", path])).split("\n").filter(Boolean);
	}

	/** For how many days upstream has had something that is not released. */
	async daysBehind(): Promise<number> {
		if (!this.released) return Number.POSITIVE_INFINITY;
		const landed = (await git(this.directory, ["log", "--first-parent", "--format=%ct", this.tip, `^${this.released}`])).split("\n").at(-1);
		return landed ? (Date.now() / 1000 - Number(landed)) / 86_400 : 0;
	}

	private async test(...args: string[]): Promise<boolean> {
		return (await $`git -C ${this.directory} ${args}`.quiet().nothrow()).exitCode === 0;
	}
}

async function git(directory: string, args: string[]): Promise<string> {
	return (await $`git -C ${directory} ${args}`.quiet().text()).trim();
}
