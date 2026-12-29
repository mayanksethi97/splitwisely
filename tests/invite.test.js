import test from "node:test";
import assert from "node:assert/strict";
import invite from "../netlify/functions/invite.mjs";
test("SendGrid accepts only approved invitations, failures stay visible", async (t) => {
  const env = {};
  globalThis.Netlify = { env: { get: (k) => env[k] } };
  t.after(() => delete globalThis.Netlify);
  const post = (authorization = "Bearer session") =>
    invite(
      new Request("https://local.test", {
        method: "POST",
        headers: { authorization },
        body: JSON.stringify({
          email: "guest@example.org",
          gid: "group",
          person: "guest",
          link: "untrusted",
        }),
      }),
    );
  assert.equal((await post("")).status, 401);
  assert.equal((await post()).status, 503);
  env.SENDGRID_API_KEY = "test-secret";
  env.SENDGRID_FROM_EMAIL = "sender@example.org";
  let rpcStatus = 403,
    sendStatus = 202;
  const mock = t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url.includes("supabase.co")) {
      assert.equal(options.headers.authorization, "Bearer session");
      return Response.json(
        { email: "guest@example.org", token: "private" },
        { status: rpcStatus },
      );
    }
    assert.equal(url, "https://api.sendgrid.com/v3/mail/send");
    assert.equal(options.headers.Authorization, "Bearer test-secret");
    const body = JSON.parse(options.body);
    assert.equal(body.from.email, env.SENDGRID_FROM_EMAIL);
    assert.equal(body.personalizations[0].to[0].email, "guest@example.org");
    assert.ok(
      body.content[0].value.includes(
        "https://splitwisely-i44t.netlify.app/#join=private",
      ),
    );
    assert.equal(body.tracking_settings.click_tracking.enable, false);
    return new Response(null, { status: sendStatus });
  });
  assert.equal((await post()).status, 403);
  rpcStatus = 429;
  assert.equal((await post()).status, 429);
  assert.equal(mock.mock.callCount(), 2);
  rpcStatus = 200;
  const response = await post();
  assert.equal(response.status, 202);
  assert.deepEqual(await response.json(), { accepted: true });
  sendStatus = 403;
  assert.equal((await post()).status, 502);
});
