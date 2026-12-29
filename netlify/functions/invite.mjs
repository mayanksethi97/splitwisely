// Only the public Supabase key is used. The caller's JWT determines permissions.
const endpoint =
  "https://abiamxflcnknmkpwvczw.supabase.co/rest/v1/rpc/splitwisely_prepare_mail";
const apikey = "sb_publishable_437wfEcfZTM_MCbscZt5ZQ_hG7vfDIV";
const reply = (status, data) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
export default async function invite(req) {
  const key = Netlify.env.get("SENDGRID_API_KEY")?.trim();
  const from = Netlify.env.get("SENDGRID_FROM_EMAIL")?.trim();
  const enabled = !!(key && from);
  if (req.method === "GET") return reply(200, { enabled });
  if (req.method !== "POST") return reply(405, {});
  const authorization = req.headers.get("authorization");
  if (!/^Bearer [^\s]+$/.test(authorization || ""))
    return reply(401, { error: "Sign in again." });
  if (!enabled)
    return reply(503, { error: "Email delivery is not configured." });
  const data = await req.json().catch(() => null);
  if (
    !data ||
    !["email", "gid", "person"].every(
      (k) => typeof data[k] === "string" && data[k].length <= 254,
    )
  )
    return reply(400, { error: "Check the invitation details." });
  const { email, gid, person } = data;
  try {
    const result = await fetch(endpoint, {
      method: "POST",
      headers: { authorization, apikey, "Content-Type": "application/json" },
      body: JSON.stringify({ payload: { email, gid, person } }),
      signal: AbortSignal.timeout(7000),
    });
    if (result.status === 429)
      return reply(429, {
        error: "Too many invitations. Wait at least a minute before retrying.",
      });
    if (!result.ok)
      return reply(403, {
        error:
          "Check the address and guest. Only a verified group owner can send invitations.",
      });
    const invitation = await result.json();
    const link =
      "https://splitwisely-i44t.netlify.app/#join=" + invitation.token;
    const delivery = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        from: { email: from, name: "Splitwisely" },
        personalizations: [{ to: [{ email: invitation.email }] }],
        subject: "You’re invited to a Splitwisely group",
        content: [
          {
            type: "text/plain",
            value:
              "A group owner invited you to share expenses on Splitwisely.\n\nSign in with the email address that received this message and accept your invitation.\n\n" +
              link +
              "\n\nThis private link expires in seven days and can be used once. If you weren’t expecting this invitation, ignore this email.",
          },
        ],
        tracking_settings: {
          click_tracking: { enable: false, enable_text: false },
          open_tracking: { enable: false },
        },
      }),
    });
    if (delivery.status !== 202)
      return reply(502, {
        error:
          "SendGrid did not accept the email. You can share the invitation manually.",
      });
    return reply(202, { accepted: true });
  } catch {
    return reply(502, {
      error: "Could not confirm delivery. Check before retrying.",
    });
  }
}
