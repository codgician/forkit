import { $ } from "bun";
import type { Fork } from "./config.ts";

/** A container without credentials. Models, upstream's code and candidates only ever run in one. */
export class Sandbox implements AsyncDisposable {
	private constructor(readonly id: string) {}

	/** The fork's files are mounted at /forkit. `source` is copied to /work. */
	static async start(image: string, fork: Fork, source?: string): Promise<Sandbox> {
		const id = await $`docker run --detach --init --volume ${fork.directory}:/forkit:ro --workdir /work --entrypoint sleep ${image} infinity`.quiet().text();
		const sandbox = new Sandbox(id.trim());
		// Git and Nix refuse a repository that belongs to someone else.
		if (source) await $`docker cp ${source}/. ${sandbox.id}:/work && docker exec ${sandbox.id} chown -R 0:0 /work`.quiet();
		return sandbox;
	}

	async run(argv: string[], signal?: AbortSignal): Promise<{ code: number; stdout: string; stderr: string }> {
		const child = Bun.spawn(["docker", "exec", this.id, ...argv], { stdout: "pipe", stderr: "pipe", signal });
		const [stdout, stderr, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
		return { code, stdout, stderr };
	}

	async [Symbol.asyncDispose](): Promise<void> {
		await $`docker rm --force --volumes ${this.id}`.quiet().nothrow();
	}
}
