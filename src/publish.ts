import { $ } from "bun";
import type { Fork } from "./config.ts";
import type { Release } from "./maintain.ts";

/** Keeps the token out of arguments, URLs and logs. */
const CREDENTIALS = '!f() { echo username=x-access-token; echo "password=$GITHUB_TOKEN"; }; f';

export async function publish(fork: Fork, { tip, released, commit, image }: Release, repository: string): Promise<void> {
	const push = (...args: string[]) => $`git -C ${repository} -c credential.helper= -c credential.helper=${CREDENTIALS} push --quiet https://github.com/${fork.repository}.git ${args}`.quiet();
	// The image goes first: if the branch then fails to move, the next run starts from the old release and does it all again.
	if (image && fork.image) {
		const deployed = `${fork.image.name}:${fork.release}`;
		await $`docker push --quiet ${image} && docker tag ${image} ${deployed} && docker push --quiet ${deployed}`.quiet();
	}
	if (commit) await push(`--force-with-lease=refs/heads/${fork.release}:${released ?? ""}`, `${commit}:refs/heads/${fork.release}`);
	if (fork.mirror) await push(`+${tip}:refs/heads/${fork.mirror}`);
}
