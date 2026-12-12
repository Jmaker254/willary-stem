import "server-only";

/**
 * Private class repositories on GitHub. Public repos can't be limited to paying
 * learners, so each learner is added as a read-only collaborator.
 *
 * With GITHUB_TOKEN set (a fine-grained token with "Administration: write" on
 * the class repos), invites are sent automatically. Without it, requests queue
 * in the admin for someone to add by hand.
 */
const USERNAME = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
const REPO = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}\/[\w.-]{1,100}$/i;

export function githubEnabled(): boolean {
  return !!process.env.GITHUB_TOKEN;
}

export function validUsername(s: string): boolean {
  return USERNAME.test(s);
}

/** Accepts "owner/repo" or a github.com URL; returns "owner/repo" or null. */
export function parseRepo(input: string): string | null {
  const s = input
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/\/+$/, "");
  return REPO.test(s) ? s : null;
}

export function repoUrl(repo: string): string {
  return `https://github.com/${repo}`;
}

export function invitationsUrl(repo: string): string {
  return `https://github.com/${repo}/invitations`;
}

async function call(method: "PUT" | "DELETE", path: string, body?: unknown): Promise<Response> {
  return fetch(`https://api.github.com${path}`, {
    method,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "willary-stem-academy",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10_000),
  });
}

async function explain(res: Response): Promise<string> {
  let msg = "";
  try {
    const j = (await res.json()) as { message?: string };
    msg = j.message ?? "";
  } catch {}
  if (res.status === 404) return "GitHub says the repository or user doesn't exist, or the token can't manage this repository.";
  if (res.status === 403) return `GitHub refused (${msg || "forbidden"}). Check the token's permissions.`;
  if (res.status === 422) return `GitHub rejected the username (${msg || "invalid"}).`;
  return `GitHub error ${res.status}${msg ? `: ${msg}` : ""}`;
}

/** Invite (or re-invite) a user with read access. */
export async function inviteCollaborator(repo: string, username: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!githubEnabled()) return { ok: false, error: "GITHUB_TOKEN isn't set." };
  if (!parseRepo(repo) || !validUsername(username)) return { ok: false, error: "Invalid repository or username." };
  try {
    const res = await call("PUT", `/repos/${repo}/collaborators/${encodeURIComponent(username)}`, { permission: "pull" });
    // 201 = invitation created, 204 = already a collaborator.
    if (res.status === 201 || res.status === 204) return { ok: true };
    return { ok: false, error: await explain(res) };
  } catch (e) {
    return { ok: false, error: `Couldn't reach GitHub (${(e as Error).message}).` };
  }
}

export async function removeCollaborator(repo: string, username: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!githubEnabled()) return { ok: false, error: "GITHUB_TOKEN isn't set." };
  if (!parseRepo(repo) || !validUsername(username)) return { ok: false, error: "Invalid repository or username." };
  try {
    const res = await call("DELETE", `/repos/${repo}/collaborators/${encodeURIComponent(username)}`);
    if (res.status === 204 || res.status === 404) return { ok: true };
    return { ok: false, error: await explain(res) };
  } catch (e) {
    return { ok: false, error: `Couldn't reach GitHub (${(e as Error).message}).` };
  }
}
