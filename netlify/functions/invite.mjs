import nodemailer from "nodemailer";
// Only the public Supabase key is used. The caller's JWT determines permissions.
const endpoint =
  "https://abiamxflcnknmkpwvczw.supabase.co/rest/v1/rpc/splitwisely_prepare_mail";
const apikey = "sb_publishable_437wfEcfZTM_MCbscZt5ZQ_hG7vfDIV";
const reply = (status, data) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
export default async function invite(req) {
  const pass = Netlify.env.get("GMAIL_APP_PASSWORD")?.replace(/\s/g, "");
  const from = Netlify.env.get("GMAIL_USER")?.trim();
  const enabled = !!(pass && from);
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
    (data.person == null
      ? typeof data.name !== "string" || data.name.length > 60
      : typeof data.person !== "string" || data.person.length > 36) ||
    !["email", "gid"].every(
      (k) => typeof data[k] === "string" && data[k].length <= 254,
    )
  )
    return reply(400, { error: "Check the invitation details." });
  const { email, gid, person, name } = data;
  try {
    const result = await fetch(endpoint, {
      method: "POST",
      headers: { authorization, apikey, "Content-Type": "application/json" },
      body: JSON.stringify({ payload: { email, gid, person, name } }),
      signal: AbortSignal.timeout(7000),
    });
    if (result.status === 409)
      return reply(409, {
        error:
          "This email is already in the group or has a pending invitation. Use the envelope beside the existing guest to resend.",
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
    const transport = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: from, pass },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 12000,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
    const delivery = await transport.sendMail({
      from: { name: "Splitwisely", address: from },
      to: { address: invitation.email, name: "" },
      envelope: { from, to: [invitation.email] },
      subject: "You’re invited to a Splitwisely group",
      text:
        "Join a group on Splitwisely to share expenses and track balances. Sign in with the email address that received this invitation.\n\nJoin group: " +
        link +
        "\n\nThis private link expires in seven days and works once. If you didn't expect this invitation, ignore this email.",
      html: `<!doctype html><html lang="en"><body style="margin:0;padding:28px 12px;background:#f6f5ff;font:16px/1.55 Arial,sans-serif;color:#202136">
      <div style="max-width:460px;margin:auto;background:white;border-radius:20px;padding:30px">
      <strong style="font-size:21px;color:#6542db">Splitwisely</strong>
      <h1 style="font-size:25px;line-height:1.25">You’re invited to a group</h1>
      <p>Join to split bills, track balances and settle up together. Sign in or create an account using the email address that received this invitation.</p>
      <a href="${link}" style="display:inline-block;margin:10px 0 16px;padding:13px 25px;color:white;background:#6340da;font-weight:bold;text-decoration:none;border-radius:10px">Join group</a>
      <p style="font-size:14px;color:#595775">Your private link works once and expires in seven days. If you weren’t expecting an invitation, you can ignore this email.</p>
      </div></body></html>`,
    });
    if (!delivery.accepted?.includes(invitation.email))
      return reply(502, {
        error:
          "Gmail did not accept the invitation. You can share the link manually.",
      });
    return reply(202, { accepted: true });
  } catch (err) {
    if (err.code === "EAUTH")
      return reply(502, {
        error:
          "Gmail sign-in failed. The site owner should check the Gmail app password.",
      });
    if (["ETIMEDOUT", "ECONNECTION", "ESOCKET"].includes(err.code))
      return reply(502, {
        error: "Could not confirm the Gmail connection. Check before retrying.",
      });
    return reply(502, {
      error: "Could not confirm delivery. Check before retrying.",
    });
  }
}
