import nodemailer from "nodemailer";
import test from "node:test";
import assert from "node:assert/strict";
import invite from "../netlify/functions/invite.mjs";
test("Gmail accepts only approved invitations, failures stay visible", async (t) => {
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
  env.GMAIL_APP_PASSWORD = "test-secret";
  env.GMAIL_USER = "sender@example.org";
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
    throw Error("Unexpected HTTP request");
  });
  const smtp = t.mock.method(nodemailer, "createTransport", (opts) => {
    assert.equal(opts.host, "smtp.gmail.com");
    assert.equal(opts.secure, true);
    assert.equal(opts.auth.pass, env.GMAIL_APP_PASSWORD);
    return {
      async sendMail(message) {
        assert.equal(message.from.address, env.GMAIL_USER);
        assert.deepEqual(message.envelope.to, ["guest@example.org"]);
        const link = "https://splitwisely-i44t.netlify.app/#join=private";
        assert.ok(message.text.includes(link));
        assert.ok(message.html.includes('href="' + link + '"'));
        if (sendStatus === 403)
          throw Object.assign(Error("sensitive"), { code: "EAUTH" });
        return { accepted: ["guest@example.org"] };
      },
    };
  });
  assert.equal((await post()).status, 403);
  rpcStatus = 429;
  assert.equal((await post()).status, 429);
  assert.equal(mock.mock.callCount(), 2);
  assert.equal(smtp.mock.callCount(), 0);
  rpcStatus = 200;
  const response = await post();
  assert.equal(response.status, 202);
  assert.deepEqual(await response.json(), { accepted: true });
  sendStatus = 403;
  assert.equal((await post()).status, 502);
});
