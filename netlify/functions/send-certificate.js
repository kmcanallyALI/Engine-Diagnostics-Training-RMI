// Emails a completion certificate notice to the course owner via Resend.
// Required env vars (set in Netlify): RESEND_API_KEY, CERT_FROM (a verified sender, e.g. "Training <training@yourdomain.com>"),
// CERT_TO (the address that receives certificates).
const COURSE = "Accessing Engine Diagnostics and Maintenance Documentation";
const TOTAL = 10;
const PASS = 8;

const json = (status, body) => ({
  statusCode: status,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

const esc = (s) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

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
  const date = String(body.date || "").slice(0, 40);
  // Only send certificates for passing scores, checked here as well as in the page.
  if (!name || !Number.isInteger(score) || score < PASS || score > TOTAL) {
    return json(400, { error: "Certificate requires a passing score" });
  }

  if (!process.env.RESEND_API_KEY || !process.env.CERT_TO || !process.env.CERT_FROM) {
    return json(500, { error: "Email not configured" });
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.CERT_FROM,
      to: [process.env.CERT_TO],
      subject: `Certificate: ${name} - ${COURSE}`,
      html:
        `<p><strong>${esc(name)}</strong> passed <em>${esc(COURSE)}</em> with ${score} of ${TOTAL}.</p>` +
        `<p>Completed: ${esc(date)}</p>`,
    }),
  });

  if (!res.ok) return json(502, { error: "Email failed" });
  return json(200, { sent: true });
};
