// Records one completed attempt as a JSON file in the course repo via the GitHub Contents API.
// Required env vars (set in Netlify): GITHUB_TOKEN (fine-grained token, Contents: read/write on this repo),
// GITHUB_REPO (e.g. "kmcanallyALI/Engine-Diagnostics-Training-RMI"), optional GITHUB_BRANCH (default "main").
const COURSE = "Accessing Engine Diagnostics and Maintenance Documentation";
const TOTAL = 10;
const PASS = 8;

const json = (status, body) => ({
  statusCode: status,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

const slug = (s) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "trainee";

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { error: "POST only" });

  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch {
    return json(400, { error: "Invalid JSON" });
  }

  const name = String(body.name || "").trim().slice(0, 60);
  const score = Number(body.score);
  if (!name || !Number.isInteger(score) || score < 0 || score > TOTAL) {
    return json(400, { error: "Invalid name or score" });
  }

  const now = new Date().toISOString();
  const record = {
    name,
    course: COURSE,
    score,
    total: TOTAL,
    passed: score >= PASS,
    recordedAt: now,
  };

  const repo = process.env.GITHUB_REPO;
  const branch = process.env.GITHUB_BRANCH || "main";
  if (!process.env.GITHUB_TOKEN || !repo) return json(500, { error: "Recording not configured" });

  const path = `results/${now.replace(/[:.]/g, "-")}-${slug(name)}.json`;
  const res = await fetch(`https://api.github.com/repos/${repo}/contents/${path}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    body: JSON.stringify({
      message: `Record attempt: ${name} ${score}/${TOTAL}`,
      content: Buffer.from(JSON.stringify(record, null, 2)).toString("base64"),
      branch,
    }),
  });

  if (!res.ok) return json(502, { error: "Could not save record" });
  return json(200, { saved: true, path });
};
