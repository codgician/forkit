/** Runs the real commands on local repositories and in real containers, with models that follow a script. */
import { afterAll, afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { $ } from "bun";

const KEY = "sk-secret-of-the-kernel";
const DAY = 86_400_000;

/** What a model does when it is its turn: run a command, give a verdict, or stop with a message. */
type Turn = { bash: string } | { verdict: string[] } | { say: string };
let maintainer: Turn[];
let reviewer: Turn[];
/** Everything that was sent to each model, in order. */
let heard: { maintainer: string[]; reviewer: string[] };
let price: number;

const gateway = Bun.serve({
	port: 0,
	async fetch(request) {
		if (new URL(request.url).pathname === "/model_group/info") {
			const costs = { cache_read_input_token_cost: price, cache_creation_input_token_cost: price };
			return Response.json({
				data: [{ supported_endpoints: ["/v1/chat/completions"], supports_reasoning: false, max_input_tokens: 1e6, max_output_tokens: 1e4, input_cost_per_token: price, output_cost_per_token: price, deployment_pricing: [{ costs }] }],
			});
		}
		const { model, messages }: { model: "maintainer" | "reviewer"; messages: unknown[] } = JSON.parse(await request.text());
		heard[model].push(JSON.stringify(messages.at(-1)));
		const turn = (model === "maintainer" ? maintainer : reviewer).shift() ?? { say: "The script ends here." };
		const call = "bash" in turn ? { name: "bash", arguments: JSON.stringify({ command: turn.bash }) } : "verdict" in turn ? { name: "verdict", arguments: JSON.stringify({ problems: turn.verdict }) } : undefined;
		const chunk = (delta: object, finish_reason: string | null = null) => ({ id: "1", object: "chat.completion.chunk", created: 1, model, choices: [{ index: 0, delta, finish_reason }] });
		const chunks = [
			chunk(call ? { role: "assistant", tool_calls: [{ index: 0, id: crypto.randomUUID(), type: "function", function: call }] } : { role: "assistant", content: "say" in turn ? turn.say : "" }),
			{ ...chunk({}, call ? "tool_calls" : "stop"), usage: { prompt_tokens: 100, completion_tokens: 100, total_tokens: 200 } },
		];
		return new Response(`${chunks.map((data) => `data: ${JSON.stringify(data)}\n\n`).join("")}data: [DONE]\n\n`, { headers: { "content-type": "text/event-stream" } });
	},
});
afterAll(() => gateway.stop(true));

let root: string;
/** The owner's repository. It carries one need on top of upstream, which has moved on since. */
let fork: string;
let upstream: string;
let env: Record<string, string>;

beforeEach(async () => {
	root = await mkdtemp(join(tmpdir(), "forkit-test-"));
	fork = join(root, "hub/owner/demo.git");
	upstream = join(root, "upstream");
	maintainer = [];
	reviewer = [];
	heard = { maintainer: [], reviewer: [] };
	price = 1e-6;
	env = {
		...(process.env as Record<string, string>),
		GATEWAY_API_KEY: KEY,
		GITHUB_TOKEN: "",
		GITHUB_STEP_SUMMARY: "",
		GIT_CONFIG_COUNT: "1",
		GIT_CONFIG_KEY_0: `url.${join(root, "hub")}/.insteadOf`,
		GIT_CONFIG_VALUE_0: "https://github.com/",
	};
	await Bun.write(join(root, "POLICY.md"), "Do your best.");
	await Bun.write(
		join(root, "forkit.toml"),
		`gateway = "http://127.0.0.1:${gateway.port}"\nmaintainer = { model = "maintainer", effort = "off" }\nreviewer = { model = "reviewer", effort = "off" }\nusd_per_run = 1\npatience_days = 7\nauthor = { name = "forkit", email = "forkit@example.invalid" }\n`,
	);
	await Bun.write(join(root, "docs/specs/demo.md"), "# owner/demo\n\n## demo-greeting\n\n`greeting` says hello.\n\n## demo-version\n\n`version` exists.\n");
	await configure();
	await Bun.write(join(root, "forks/demo/Dockerfile"), "FROM alpine:3.23\nRUN apk add --no-cache bash git\n");
	await Bun.write(
		join(root, "forks/demo/check"),
		`#!/bin/sh
grep -q hello greeting && a=true || a=false
[ -f version ] && b=true || b=false
echo '{"need": "demo-greeting", "ok": '$a', "detail": ["no hello"]}'
echo '{"need": "demo-version", "ok": '$b', "detail": ["no version"]}'
`,
	);
	await $`chmod +x forks/demo/check`.cwd(root);

	await $`git init --quiet --initial-branch main ${upstream}`;
	await commit(upstream, "echo 1 > version", Date.now() - 20 * DAY);
	await $`git init --quiet --bare --initial-branch main ${fork}`;
	await $`git push --quiet ${fork} main:main`.cwd(upstream);
	await $`git checkout --quiet -b my`.cwd(upstream);
	await commit(upstream, "echo hello > greeting");
	await $`git push --quiet ${fork} my:my && git checkout --quiet main && git branch --quiet -D my`.cwd(upstream);
	await commit(upstream, "echo 2 > version", Date.now() - 2 * DAY);
});
afterEach(() => rm(root, { recursive: true, force: true }));

async function configure(extra = "") {
	await Bun.write(join(root, "forks/demo/fork.toml"), `repository = "owner/demo"\nmirror = "main"\nrelease = "my"\nupstream = { url = "${upstream}", branch = "main" }\n${extra}`);
}

async function commit(directory: string, change: string, date = Date.now()) {
	const when = new Date(date).toISOString();
	await $`sh -c ${change} && git add --all && git -c user.name=x -c user.email=x@example.invalid commit --quiet --message ${change}`.cwd(directory).env({ ...env, GIT_AUTHOR_DATE: when, GIT_COMMITTER_DATE: when });
}

async function forkit(command: "maintain" | "publish") {
	const { exitCode, stdout, stderr } = await $`bun ${join(import.meta.dir, "../src/main.ts")} ${command} demo`.cwd(root).env(env).quiet().nothrow();
	return { exitCode, output: stdout.toString() + stderr.toString() };
}

const tip = async (repository: string, branch: string) => (await $`git -C ${repository} rev-parse ${branch}`.text()).trim();
const file = (repository: string, path: string) => $`git -C ${repository} show ${path}`.quiet().nothrow().text();
const carry = 'git cherry-pick fork/my && git log -1 --format="by %cn"';

test("a candidate that passes is released, and the mirror follows upstream", async () => {
	maintainer = [{ bash: `${carry}; env; cat /proc/1/environ; ls /var/run/docker.sock` }, { say: "Nothing changes for you." }];
	reviewer = [{ bash: "cat greeting version" }, { verdict: [] }];
	const { exitCode, output } = await forkit("maintain");
	expect(output).toContain("Nothing changes for you.");
	expect(exitCode).toBe(0);
	// The agent was told what to do, worked under forkit's name and could not find a credential.
	expect(heard.maintainer[0]).toContain("demo-greeting");
	expect(heard.maintainer[1]).toContain("by forkit");
	expect(heard.maintainer[1]).toContain("docker.sock: No such file");
	expect(heard.maintainer.join()).not.toContain(KEY);
	expect(heard.reviewer[1]).toContain("hello\\n2");
	// Nothing goes out before `publish`.
	expect(await file(fork, "my:version")).toBe("1\n");

	expect(await forkit("publish")).toEqual({ exitCode: 0, output: "" });
	expect(await file(fork, "my:version")).toBe("2\n");
	expect(await file(fork, "my:greeting")).toBe("hello\n");
	expect(await tip(fork, "main")).toBe(await tip(upstream, "main"));

	// The next day there is nothing to do, and no model is asked.
	heard = { maintainer: [], reviewer: [] };
	expect((await forkit("maintain")).output).toContain("Up to date");
	expect(heard).toEqual({ maintainer: [], reviewer: [] });
});

test("what the check finds goes back to the maintainer until it is fixed", async () => {
	maintainer = [{ say: "Upstream does it all." }, { bash: carry }, { say: "Fixed." }];
	reviewer = [{ verdict: [] }];
	expect((await forkit("maintain")).output).toContain("Next release");
	expect(heard.maintainer[1]).toContain("demo-greeting: no hello");
	expect(heard.maintainer[1]).not.toContain("demo-version");
	// Plain upstream carries nothing that could be reviewed.
	expect(heard.reviewer).toHaveLength(1);
});

test("without agreement with the reviewer nothing is released", async () => {
	const before = await tip(fork, "my");
	maintainer = [{ bash: carry }, { say: "Done." }, { say: "That is intended." }];
	reviewer = [{ verdict: ["greeting is rude"] }, { say: "I still think so." }, { verdict: ["greeting is rude"] }];
	const { exitCode, output } = await forkit("maintain");
	expect(output).toContain("greeting is rude");
	expect(output).toContain("No new release");
	expect(exitCode).toBe(0);
	expect(heard.maintainer[2]).toContain("greeting is rude");
	expect(heard.reviewer[1]).toContain("That is intended.");
	expect(heard.reviewer[2]).toContain("verdict");
	await forkit("publish");
	expect(await tip(fork, "my")).toBe(before);
	expect(await tip(fork, "main")).toBe(await tip(upstream, "main"));
});

test("the owner hears about a fork that stays behind for too long", async () => {
	await $`git reset --quiet --hard HEAD~1`.cwd(upstream);
	await commit(upstream, "echo 2 > version", Date.now() - 8 * DAY);
	maintainer = [{ say: "I give up." }, { say: "I give up." }];
	const { exitCode, output } = await forkit("maintain");
	expect(output).toContain("8.0 days behind");
	expect(exitCode).toBe(1);
});

test("CI and work that ignores upstream are refused before anyone reviews them", async () => {
	maintainer = [
		{ bash: "mkdir -p .github/workflows && echo 'on: push' > .github/workflows/x.yml && git add --all && git commit --quiet --message ci" },
		{ say: "Done." },
		{ bash: "git reset --quiet --hard fork/my" },
		{ say: "The old release is fine." },
		{ say: "It really is." },
	];
	expect((await forkit("maintain")).output).toContain("No new release");
	expect(heard.maintainer[2]).toContain(".github/workflows/x.yml");
	expect(heard.maintainer[4]).toContain("does not build on the upstream tip");
	expect(heard.reviewer).toEqual([]);
});

test("a need that the check does not report on is not met", async () => {
	await Bun.write(join(root, "forks/demo/check"), `#!/bin/sh\necho '{"need": "demo-greeting", "ok": true}'\necho crashed >&2\nexit 3\n`);
	maintainer = [{ say: "Done." }, { say: "Done." }];
	expect((await forkit("maintain")).output).toContain("No new release");
	expect(heard.maintainer[1]).toContain("demo-version: no result, /forkit/check exited with 3:\\ncrashed");
	expect(heard.maintainer[1]).not.toContain("demo-greeting:");
});

test("new needs are worked on although upstream has not moved", async () => {
	await $`git fetch --quiet ${fork} my && git merge --quiet --ff-only main && git push --quiet --force ${fork} main:main`.cwd(upstream);
	await $`git checkout --quiet -b my && git -c user.name=x -c user.email=x@example.invalid cherry-pick FETCH_HEAD && git push --quiet --force ${fork} my:my && git checkout --quiet main`.cwd(upstream).quiet();
	expect((await forkit("maintain")).output).toContain("Up to date");
	await Bun.write(join(root, "docs/specs/demo.md"), `${await Bun.file(join(root, "docs/specs/demo.md")).text()}\n## demo-new\n\nSomething new.\n`);
	maintainer = [{ say: "I cannot." }, { say: "I cannot." }];
	const { exitCode, output } = await forkit("maintain");
	expect(output).toContain("No new release");
	expect(heard.maintainer[1]).toContain("demo-new: no result");
	// Waiting does not help here, so the owner hears about it at once.
	expect(exitCode).toBe(1);
});

test("a run stops when its budget is spent", async () => {
	price = 1;
	maintainer = [{ bash: carry }, { say: "Done." }];
	const { exitCode, output } = await forkit("maintain");
	expect(output).toContain("The budget of $1 ran out.");
	expect(exitCode).toBe(0);
	expect(heard.maintainer).toHaveLength(1);
});

test("a release branch that moved in the meantime is not overwritten", async () => {
	maintainer = [{ bash: carry }, { say: "Done." }];
	reviewer = [{ verdict: [] }];
	expect((await forkit("maintain")).output).toContain("Next release");
	const clone = join(root, "clone");
	await $`git clone --quiet --branch my ${fork} ${clone}`;
	await commit(clone, "echo mine > greeting");
	await $`git push --quiet origin my`.cwd(clone);
	expect((await forkit("publish")).exitCode).not.toBe(0);
	expect(await file(fork, "my:greeting")).toBe("mine\n");
});

test("an image is checked as it was built, not as the sources promise", async () => {
	await configure('image = { name = "forkit.invalid/demo", dockerfile = "Dockerfile" }\n');
	const image = (body: string) => `printf 'FROM alpine:3.23\\nWORKDIR /work\\n${body}\\n' > Dockerfile && git add --all && git commit --quiet --message image`;
	maintainer = [
		{ bash: `${carry} && ${image("COPY nothing .")}` },
		{ say: "Done." },
		{ bash: image("COPY version .") },
		{ say: "Done." },
		{ bash: image("COPY version greeting ./") },
		{ say: "Done." },
	];
	reviewer = [{ verdict: [] }, { verdict: [] }, { verdict: [] }];
	expect((await forkit("maintain")).output).toContain("Next release");
	expect(heard.maintainer[2]).toContain("The image does not build");
	expect(heard.maintainer[4]).toContain("demo-greeting: no hello");
	const outcome = await Bun.file(join(root, "work/demo/outcome.json")).json();
	expect(outcome.image).toBe(`forkit.invalid/demo:my-${outcome.commit.slice(0, 8)}`);
	const built = (await $`docker images --quiet forkit.invalid/demo`.text()).trim().split("\n");
	await $`docker rmi --force ${built}`.quiet();
});
