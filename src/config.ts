import { join } from "node:path";
import { z } from "zod";

const Model = z.strictObject({ model: z.string(), effort: z.enum(["off", "minimal", "low", "medium", "high", "xhigh"]) });

const Settings = z.strictObject({
	/** Serves the models and describes them. */
	gateway: z.url(),
	maintainer: Model,
	reviewer: Model,
	usd_per_run: z.number().positive(),
	patience_days: z.number().positive(),
	/** Who commits in the forks. */
	author: z.strictObject({ name: z.string(), email: z.string() }),
});
export type Settings = z.infer<typeof Settings>;

const Fork = z.strictObject({
	/** `owner/name` on GitHub. The branches and the image below are all that forkit writes to. */
	repository: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
	upstream: z.strictObject({ url: z.string(), branch: z.string() }),
	/** Branch that is kept equal to upstream. */
	mirror: z.string().optional(),
	/** Branch that is upstream plus what the needs take. */
	release: z.string().optional(),
	/** Built from `dockerfile` in the release branch and tagged with that branch's name. */
	image: z.strictObject({ name: z.string(), dockerfile: z.string() }).optional(),
});

export interface Fork extends z.infer<typeof Fork> {
	name: string;
	/** Holds fork.toml, Dockerfile and check. */
	directory: string;
	/** What the owner needs, as text and as the ids that `check` reports on. */
	spec: string;
	needs: string[];
}

export async function loadSettings(root: string): Promise<Settings> {
	return Settings.parse(Bun.TOML.parse(await Bun.file(join(root, "forkit.toml")).text()));
}

export async function loadFork(root: string, name: string): Promise<Fork> {
	const directory = join(root, "forks", name);
	const fork = Fork.parse(Bun.TOML.parse(await Bun.file(join(directory, "fork.toml")).text()));
	const spec = fork.release ? await Bun.file(join(root, "docs/specs", `${name}.md`)).text() : "";
	const needs = [...spec.matchAll(/^## (\S+)$/gm)].map(([, id]) => id!);
	if (fork.release && !needs.length) throw new Error(`docs/specs/${name}.md states no needs. A fork without needs is a mirror.`);
	return { ...fork, name, directory, spec, needs };
}
