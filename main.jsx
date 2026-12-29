import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import {
  CircleCheck,
  LayoutDashboard,
  Users,
  ContactRound,
  ReceiptText,
  Settings,
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRightLeft,
  ChevronRight,
  ArrowRight,
  Utensils,
  ShoppingBasket,
  Car,
  Clapperboard,
  Zap,
  BedDouble,
  ShoppingBag,
  HandCoins,
  X,
  Menu,
  UserPlus,
  Pencil,
  Trash2,
  Copy,
  Download,
  ChartPie,
  Eye,
  EyeOff,
  Mail,
  RefreshCw,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "./style.css";
import { split, cents, date, balances, transfers } from "./ledger";
const url = import.meta.env.VITE_SUPABASE_URL;
const db = url && createClient(url, import.meta.env.VITE_SUPABASE_KEY);
const token = location.hash.match(/^#join=([a-f0-9-]+)$/)?.[1];
if (token) sessionStorage.invite = token;
const categories = {
  Food: Utensils,
  Groceries: ShoppingBasket,
  Travel: Car,
  Entertainment: Clapperboard,
  Bills: Zap,
  Stay: BedDouble,
  Shopping: ShoppingBag,
  Other: ReceiptText,
  Payment: HandCoins,
};
const icons = [
  "🏝️",
  "🏠",
  "🍕",
  "🏔️",
  "✈️",
  "🎉",
  "🏢",
  "☕",
  "⚽",
  "🚗",
  "🛍️",
  "💜",
];
const currencies = ["INR", "USD", "EUR", "GBP", "CAD", "AUD", "SGD", "AED"];
const money = (v, c) =>
  new Intl.NumberFormat(c === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency: c,
    minimumFractionDigits: 2,
  }).format(Math.abs(v) / 100);
const uid = () => crypto.randomUUID();
const me = (g) => g.me;
const who = (g, id) =>
  id === me(g) ? "You" : g.people.find((p) => p.id === id)?.name || "Unknown";
const owner = (g) => me(g) === g.owner;
function Avatar({ name }) {
  return (
    <span className={"avatar tone" + (name.charCodeAt(0) % 6)}>
      {name
        .split(" ")
        .slice(0, 2)
        .map((n) => n[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}
function Field({ label, children, ...props }) {
  return (
    <label>
      {label}
      {children || <input required {...props} />}
    </label>
  );
}
async function rpc(op, data = {}) {
  const result = await db.rpc("splitwisely_api", { op, data });
  if (result.error) throw result.error;
  return result.data;
}
function App() {
  const [session, setSession] = state(null),
    [groups, set] = state([]),
    [pending, setPending] = state([]),
    [page, go] = state("Overview"),
    [dialog, open] = state(sessionStorage.invite ? "Sign in" : ""),
    [err, error] = state(""),
    [busy, wait] = state(false),
    [menu, show] = state(false),
    [cur, currency] = state("INR"),
    [q, search] = state(""),
    [hidden, hide] = state(false),
    [notice, tell] = state("");
  const name = String(
    session?.user.user_metadata?.display_name ||
      session?.user.user_metadata?.full_name ||
      session?.user.email?.split("@")[0] ||
      "Member",
  );
  const [google, enableGoogle] = state(false);
  useEffect(() => {
    if (url)
      fetch(url + "/auth/v1/settings", {
        headers: { apikey: import.meta.env.VITE_SUPABASE_KEY },
      })
        .then((r) => r.json())
        .then((s) => enableGoogle(s.external?.google === true))
        .catch(() => {});
    const failure = new URLSearchParams(location.hash.slice(1)).get(
      "error_description",
    );
    if (failure) {
      error(failure);
      history.replaceState({}, "", location.pathname);
    }
  }, []);
  useEffect(() => {
    if (!db) return;
    const join = () => {
      const match = location.hash.match(/^#join=([a-f0-9-]+)$/);
      if (match) {
        sessionStorage.invite = match[1];
        db.auth
          .getSession()
          .then(({ data }) => modal(data.session ? "Join group" : "Sign in"));
      }
    };
    window.addEventListener("hashchange", join);
    const { data } = db.auth.onAuthStateChange((event, s) => {
      if (event === "PASSWORD_RECOVERY") open("New password");
      if (event === "SIGNED_OUT") {
        set([]);
        setPending([]);
        mark("");
        navigate("Overview");
      }
      setSession(s);
    });
    return () => {
      window.removeEventListener("hashchange", join);
      data.subscription.unsubscribe();
    };
  }, []);
  const [loaded, mark] = state(""),
    seq = React.useRef(0);
  useEffect(() => {
    if (!session) return;
    let active = true;
    const refresh = async () => {
      const v = ++seq.current;
      try {
        const [rows, invitations] = await Promise.all([
          rpc("list"),
          rpc("pending"),
        ]);
        if (active && seq.current === v) {
          set(rows);
          setPending(invitations);
          mark(session.user.id);
        }
      } catch (e) {
        if (active) error(e.message);
      }
    };
    open((prev) =>
      prev === "New password"
        ? prev
        : sessionStorage.invite
          ? "Join group"
          : "",
    );
    go("Overview");
    refresh();
    const tick = setInterval(() => {
      if (!document.hidden) refresh();
    }, 15000);
    return () => {
      active = false;
      clearInterval(tick);
    };
  }, [session?.user.id]);
  function navigate(p) {
    go(p);
    show(false);
    search("");
    modal("");
    window.scrollTo(0, 0);
  }
  function modal(m) {
    if (!m && dialog === "Join group") {
      delete sessionStorage.invite;
      history.replaceState({}, "", location.pathname);
    }
    open(m);
    error("");
    tell("");
    show(false);
  }
  async function run(fn) {
    if (busy) return;
    wait(true);
    error("");
    tell("");
    try {
      await fn();
    } catch (e) {
      error(e.message);
    } finally {
      wait(false);
    }
  }
  async function act(op, data, after) {
    const id = await rpc(op, data);
    if (op === "join") {
      setPending((prev) => prev.filter((i) => i.token !== data.token));
      delete sessionStorage.invite;
      history.replaceState({}, "", location.pathname);
    }
    seq.current++;
    set(await rpc("list"));
    if (after === "stay") return;
    if (after === "group") navigate(id);
    else if (after) navigate(after);
    else modal("");
  }
  const group = groups.find((g) => g.id === page);
  useEffect(() => {
    if (!group && page.includes("-")) navigate("Overview");
  }, [groups, page]);
  const list = group ? [group] : groups;
  const cs = [...new Set(list.map((g) => g.currency))];
  const c = cs.includes(cur) ? cur : cs[0] || cur;
  const rows = list
    .flatMap((g) => g.entries.map((e) => ({ g, e })))
    .sort((a, b) => b.e.date.localeCompare(a.e.date));
  const friends = list.flatMap((g) => balances(g, me(g)));
  const active = friends.filter((f) => f.g.currency === c && f.net);
  const owed = active.reduce((a, f) => a + Math.max(0, f.net), 0),
    owe = active.reduce((a, f) => a - Math.min(0, f.net), 0);
  const net = owed - owe;
  const totals = Object.groupBy(
    rows.filter((r) => r.g.currency === c && r.e.mode !== "Payment"),
    (r) => r.e.category,
  );
  const overview = page === "Overview" || group;
  const m = !session
    ? ["Sign up", "Forgot password"].includes(dialog)
      ? dialog
      : "Sign in"
    : typeof dialog === "string"
      ? dialog
      : dialog.type;
  const target = dialog.gid ? groups.find((g) => g.id === dialog.gid) : group;
  const entry = dialog.e;
  const add = () =>
    modal(
      groups.length ? { type: "Add expense", gid: group?.id } : "Create group",
    );
  const settle = (f) => modal({ type: "Settle up", f: f || active[0] });
  const link = (text, p) => (
    <button className="link" onClick={() => navigate(p)}>
      {text}
      <ArrowRight size={16} />
    </button>
  );
  const account = (
    <button className="account" onClick={() => modal("Settings")}>
      <Avatar name={String(name)} />
      <span>
        {String(name)}
        <small>My account</small>
      </span>
      <Settings size={19} />
    </button>
  );
  const brand = (
    <button className="brand" onClick={() => navigate("Overview")}>
      <img width="36" src="/mark.svg" />
      Splitwisely
    </button>
  );
  const price = (v, code = c) => (hidden ? "••••" : money(v, code));
  if (session && loaded !== session.user.id)
    return (
      <main>
        {err || "Loading your groups…"}{" "}
        <button
          onClick={() =>
            db.auth.signOut({ scope: "local" }).then(() => location.reload())
          }
        >
          Sign out
        </button>
      </main>
    );
  function exportCSV() {
    const lines = [
      [
        "Date",
        "Group",
        "Description",
        "Category",
        "Currency",
        "Amount",
        "Paid by",
        "Split",
        "Participant",
        "Share",
        "Note",
      ],
      ...rows.flatMap(({ e, g }) =>
        Object.entries(e.parts).map(([id, v]) => [
          e.date,
          g.name,
          e.title,
          e.category,
          g.currency,
          e.total / 100,
          who(g, e.payer),
          e.mode,
          who(g, id),
          v / 100,
          e.note,
        ]),
      ),
    ];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [
          lines
            .map((r) =>
              r
                .map(
                  (v) =>
                    '"' +
                    String(v ?? "")
                      .replace(/^([=+@\-\s])/, "'$1")
                      .replaceAll('"', '""') +
                    '"',
                )
                .join(","),
            )
            .join("\r\n"),
        ],
        { type: "text/csv" },
      ),
    );
    a.download = "Splitwisely.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  const expenseList = (
    <section>
      <header>
        <h2>{overview ? "Recent expenses" : "Expenses"}</h2>
        {page === "Overview" ? (
          link("View all", "Expenses")
        ) : (
          <button className="link" onClick={exportCSV}>
            <Download /> CSV
          </button>
        )}
      </header>
      {page !== "Overview" && (
        <input
          placeholder="Search expenses, categories or groups"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      )}
      {rows
        .filter(({ e, g }) =>
          [e.title, g.name, e.category, who(g, e.payer), e.date]
            .join(" ")
            .toLowerCase()
            .includes(q.toLowerCase()),
        )
        .slice(0, page === "Overview" ? 6 : undefined)
        .map(({ e, g }) => {
          const Icon = Object.hasOwn(categories, e.category)
            ? categories[e.category]
            : ReceiptText;
          const own = e.payer === me(g),
            delta = (own ? e.total : 0) - (e.parts[me(g)] || 0);
          return (
            <button
              key={e.id}
              className="row"
              onClick={() => modal({ type: "Expense details", gid: g.id, e })}
            >
              <span
                className={
                  "tile tone" + Object.keys(categories).indexOf(e.category)
                }
              >
                <Icon />
              </span>
              <span className="grow">
                {e.title}
                <small>
                  {g.name} ·{" "}
                  {e.date === date()
                    ? "Today"
                    : e.date === date(1)
                      ? "Yesterday"
                      : new Date(e.date + "T12:00").toLocaleDateString(
                          "en-GB",
                          { day: "numeric", month: "short" },
                        )}
                </small>
              </span>
              <span className="paid">
                {who(g, e.payer)} paid
                <small>{price(e.total, g.currency)}</small>
              </span>
              <span
                className={
                  "end " + (delta > 0 ? "green" : delta < 0 ? "red" : "")
                }
              >
                {e.mode === "Payment"
                  ? "Settled"
                  : delta > 0
                    ? "You lent"
                    : delta < 0
                      ? "You borrowed"
                      : "No share"}
                <b>{price(delta, g.currency)}</b>
              </span>
            </button>
          );
        })}
      {!rows.length && <p>No expenses yet. Add a bill to start splitting.</p>}
      {q &&
        !rows.some(({ e, g }) =>
          [e.title, g.name, e.category, who(g, e.payer), e.date]
            .join(" ")
            .toLowerCase()
            .includes(q.toLowerCase()),
        ) && <p>No matching expenses.</p>}
    </section>
  );
  const balancesList = (
    <section>
      <header>
        <h2>
          {page === "Friends"
            ? "All friends"
            : group
              ? "Your balances"
              : "Balances"}
        </h2>
        {page === "Overview" ? (
          link("View all", "Friends")
        ) : group ? (
          <button
            className="link"
            onClick={() => modal({ type: "Members", gid: group.id })}
          >
            Members
          </button>
        ) : null}
      </header>
      {(page === "Friends" ? friends : active)
        .slice(0, page === "Overview" ? 5 : undefined)
        .map((f) => (
          <button
            key={f.g.id + f.id}
            className="row"
            onClick={() => (f.net ? settle(f) : navigate(f.g.id))}
          >
            <Avatar name={f.name} />
            <span className="grow">
              {f.name}
              <small>
                {f.g.name}
                {f.g.simplify ? " · Simplified" : ""}
              </small>
            </span>
            <span
              className={
                "end " + (f.net > 0 ? "green" : f.net < 0 ? "red" : "")
              }
            >
              {f.net > 0 ? "Owes you" : f.net ? "You owe" : "Settled"}
              <b>{price(f.net, f.g.currency)}</b>
            </span>
          </button>
        ))}
      {!active.length && page !== "Friends" && (
        <p>{group ? "You’re settled up." : "All settled up."}</p>
      )}
      {(!group || owner(group)) && (
        <button
          className="wide soft"
          onClick={() =>
            groups.length
              ? modal({
                  type: "Members",
                  gid: group?.id || groups.find(owner)?.id || groups[0].id,
                })
              : modal("Create group")
          }
        >
          <UserPlus /> Add people
        </button>
      )}
    </section>
  );
  return (
    <>
      {session && (
        <>
          <div className="mobile">
            <button aria-label="Menu" onClick={() => show(true)}>
              <Menu />
            </button>
            {brand}
            <button className="link" onClick={() => modal("Settings")}>
              <Settings />
            </button>
          </div>
          {menu && <div className="shade" onClick={() => show(false)} />}
          <aside className={menu ? "show" : ""}>
            {brand}
            <nav>
              {Object.entries({
                Overview: LayoutDashboard,
                Groups: Users,
                Friends: ContactRound,
                Expenses: ReceiptText,
                Reports: ChartPie,
              }).map(([p, I]) => (
                <button
                  key={p}
                  className={p === page ? "on" : ""}
                  onClick={() => navigate(p)}
                >
                  <I />
                  {p}
                </button>
              ))}
            </nav>
            <header>
              <strong>My groups</strong>
              <button
                aria-label="Create group"
                onClick={() => modal("Create group")}
              >
                <Plus />
              </button>
            </header>
            <div className="sidegroups">
              {groups.map((g) => (
                <button
                  key={g.id}
                  className={page === g.id ? "on" : ""}
                  onClick={() => navigate(g.id)}
                >
                  <span>{g.icon}</span>
                  {g.name}
                </button>
              ))}
            </div>
            <button className="new" onClick={() => modal("Create group")}>
              <Plus />
              Create group
            </button>
            <div className="bottom">{account}</div>
          </aside>
          <main>
            <div className="wrap">
              <header className="heading">
                <h1>{group ? group.icon + " " + group.name : page}</h1>
                <div className="actions">
                  {group && owner(group) && (
                    <button
                      className="outline"
                      onClick={() => modal({ type: "Members", gid: group.id })}
                    >
                      <UserPlus />
                      Invite by email
                    </button>
                  )}
                  {group && owner(group) && (
                    <button
                      className="outline"
                      aria-label="Edit group"
                      onClick={() => modal("Edit group")}
                    >
                      <Pencil />
                    </button>
                  )}
                  {page === "Groups" ? (
                    <button
                      className="primary"
                      onClick={() => modal("Create group")}
                    >
                      <Plus />
                      Create group
                    </button>
                  ) : (
                    <>
                      <button className="outline" onClick={() => settle()}>
                        <ArrowRightLeft />
                        Settle up
                      </button>
                      <button className="primary" onClick={add}>
                        <Plus />
                        Add expense
                      </button>
                    </>
                  )}
                </div>
              </header>
              {err && !dialog && <p className="red">{err}</p>}
              {pending.length > 0 && ["Overview", "Groups"].includes(page) && (
                <section>
                  <h2>Group invitations</h2>
                  {pending.map((i) => (
                    <div className="row invitation" key={i.token}>
                      <span className="tile">{i.icon}</span>
                      <span className="grow">
                        {i.name}
                        <small>
                          {i.inviter} invited you as {i.guest} · Expires{" "}
                          {new Date(i.expires).toLocaleDateString()}
                        </small>
                      </span>
                      <button
                        disabled={busy}
                        className="primary"
                        onClick={() =>
                          run(() => act("join", { token: i.token }, "group"))
                        }
                      >
                        Join group
                      </button>
                    </div>
                  ))}
                </section>
              )}
              {!groups.length && !pending.length && (
                <section>
                  <h2>Start your first group</h2>
                  <p>
                    Add your housemates, travel buddies or friends to split a
                    bill.
                  </p>
                  <button
                    className="primary"
                    onClick={() => modal("Create group")}
                  >
                    Create group
                  </button>
                </section>
              )}
              {cs.length > 1 && (overview || page === "Reports") && (
                <select
                  className="pick"
                  value={c}
                  onChange={(e) => currency(e.target.value)}
                >
                  {cs.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              )}
              {overview && (
                <>
                  <div className="hero">
                    <img src="/wallet.png" alt="" />
                    <div>
                      Total balance
                      <button
                        aria-label="Toggle amounts"
                        onClick={() => hide(!hidden)}
                      >
                        {hidden ? <EyeOff /> : <Eye />}
                      </button>
                    </div>
                    <h3>
                      {net < 0 && !hidden ? "−" : ""}
                      {price(net)}
                    </h3>
                    <div className="numbers">
                      <span>
                        <i className="green">
                          <ArrowDownLeft />
                        </i>
                        <span>
                          You are owed<b className="green">{price(owed)}</b>
                        </span>
                      </span>
                      <span>
                        <i className="red">
                          <ArrowUpRight />
                        </i>
                        <span>
                          You owe<b className="red">{price(owe)}</b>
                        </span>
                      </span>
                    </div>
                  </div>
                  {group && (
                    <FinalStatus
                      g={group}
                      {...{ busy, run, act, modal, price, settle, friends }}
                    />
                  )}
                  <div className="columns">
                    {expenseList}
                    {balancesList}
                  </div>
                </>
              )}
              {page === "Groups" && (
                <section>
                  {groups.map((g) => (
                    <button
                      key={g.id}
                      className="row"
                      onClick={() => navigate(g.id)}
                    >
                      <span className="tile">{g.icon}</span>
                      <span className="grow">
                        {g.name}
                        <small>
                          {g.people.length} members · {g.currency}
                        </small>
                      </span>
                      {g.entries.length} entries
                      <ChevronRight />
                    </button>
                  ))}
                </section>
              )}
              {page === "Friends" && balancesList}
              {page === "Expenses" && expenseList}
              {page === "Reports" && (
                <section>
                  <header>
                    <h2>Group spending · {c}</h2>
                    <button className="link" onClick={exportCSV}>
                      <Download />
                      Export CSV
                    </button>
                  </header>
                  {[
                    ["Total", Object.values(totals).flat()],
                    ...Object.entries(totals),
                  ].map(([cat, items]) => (
                    <div className="row" key={cat}>
                      <span className="grow">{cat}</span>
                      <span>
                        {price(items.reduce((s, r) => s + r.e.total, 0))}
                        <small>
                          Your share{" "}
                          {price(
                            items.reduce(
                              (s, r) => s + (r.e.parts[me(r.g)] || 0),
                              0,
                            ),
                          )}
                        </small>
                      </span>
                    </div>
                  ))}
                </section>
              )}
            </div>
          </main>
        </>
      )}
      {m && (
        <div
          className={session ? "shade center" : "welcome"}
          onMouseDown={(ev) => {
            if (session && ev.target === ev.currentTarget && !busy) modal("");
          }}
        >
          {!session && (
            <div className="intro">
              {brand}
              <div>
                <img className="art" src="/wallet.png" alt="" />
                <h1>Split bills with friends</h1>
                <p>Share expenses, track balances and settle up together.</p>
              </div>
            </div>
          )}
          <section role="dialog" aria-label={m} key={m}>
            <header>
              <h2>{m}</h2>
              {session && (
                <button
                  disabled={busy}
                  aria-label="Close"
                  onClick={() => modal("")}
                >
                  <X />
                </button>
              )}
            </header>
            <fieldset disabled={busy}>
              {[
                "Sign in",
                "Sign up",
                "Forgot password",
                "New password",
              ].includes(m) && (
                <form
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    const { email, password, display_name } =
                      Object.fromEntries(new FormData(ev.target));
                    run(async () => {
                      if (!db)
                        throw Error("Supabase configuration is missing.");
                      const result =
                        m === "Sign up"
                          ? await db.auth.signUp({
                              email,
                              password,
                              options: {
                                data: { display_name },
                                emailRedirectTo: location.origin,
                              },
                            })
                          : m === "Sign in"
                            ? await db.auth.signInWithPassword({
                                email,
                                password,
                              })
                            : m === "New password"
                              ? await db.auth.updateUser({ password })
                              : await db.auth.resetPasswordForEmail(email, {
                                  redirectTo: location.origin,
                                });
                      if (result.error) throw result.error;
                      if (
                        m === "Forgot password" ||
                        (m === "Sign up" && !result.data.session)
                      )
                        tell(
                          "Check your email for the link, then return here to sign in.",
                        );
                      else modal(sessionStorage.invite ? "Join group" : "");
                    });
                  }}
                >
                  {sessionStorage.invite && (
                    <p>
                      Sign in or create an account to accept your invitation.
                    </p>
                  )}
                  {["Sign in", "Sign up"].includes(m) && google && (
                    <>
                      <button
                        className="outline"
                        type="button"
                        onClick={() =>
                          run(async () => {
                            const { error } = await db.auth.signInWithOAuth({
                              provider: "google",
                              options: { redirectTo: location.origin + "/" },
                            });
                            if (error) throw error;
                          })
                        }
                      >
                        <span className="google">G</span>Continue with Google
                      </button>
                      <small className="or">or use email</small>
                    </>
                  )}
                  {m === "Sign up" && (
                    <Field
                      label="Your name"
                      name="display_name"
                      maxLength={60}
                    />
                  )}
                  {m !== "New password" && (
                    <Field label="Email" type="email" name="email" />
                  )}
                  {m !== "Forgot password" && (
                    <Field
                      label="Password"
                      type="password"
                      minLength={8}
                      name="password"
                    />
                  )}
                  <button className="primary">
                    {m === "Forgot password"
                      ? "Send reset link"
                      : m === "New password"
                        ? "Update password"
                        : m}
                  </button>
                  {m === "Sign in" ? (
                    <>
                      <button
                        type="button"
                        className="link"
                        onClick={() => modal("Sign up")}
                      >
                        Create account
                      </button>
                      <button
                        type="button"
                        onClick={() => modal("Forgot password")}
                      >
                        Forgot password?
                      </button>
                    </>
                  ) : (
                    <button type="button" onClick={() => modal("Sign in")}>
                      Back to sign in
                    </button>
                  )}
                </form>
              )}
              {m === "Join group" && (
                <>
                  <p>
                    Accept this invitation{" "}
                    {pending.find((i) => i.token === sessionStorage.invite)
                      ?.name && (
                      <strong>
                        to{" "}
                        {
                          pending.find((i) => i.token === sessionStorage.invite)
                            .name
                        }{" "}
                      </strong>
                    )}
                    as {session?.user.email}? You’ll use the name and balance
                    assigned by the group owner.
                  </p>
                  <button
                    className="primary"
                    onClick={() =>
                      run(() =>
                        act("join", { token: sessionStorage.invite }, "group"),
                      )
                    }
                  >
                    Accept invitation
                  </button>
                </>
              )}
              {m === "Settings" && (
                <>
                  <p>{session.user.email}</p>
                  <button onClick={() => modal("New password")}>
                    Change password
                  </button>
                  <button
                    onClick={() =>
                      run(async () => {
                        await db.auth.signOut({ scope: "local" });
                        location.replace("/");
                      })
                    }
                  >
                    Sign out
                  </button>
                </>
              )}
              {["Edit group", "Create group"].includes(m) && (
                <form
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    const d = Object.fromEntries(new FormData(ev.target));
                    run(() =>
                      act(
                        m === "Edit group" ? "rename" : "create",
                        {
                          ...d,
                          gid: group?.id,
                          myName: String(name).slice(0, 60),
                        },
                        "group",
                      ),
                    );
                  }}
                >
                  <Field
                    label="Group name"
                    name="name"
                    maxLength={70}
                    pattern=".*\S.*"
                    defaultValue={m === "Edit group" ? group.name : ""}
                  />
                  <Field label="Group icon">
                    <select
                      name="icon"
                      defaultValue={m === "Edit group" ? group.icon : icons[0]}
                    >
                      {icons.map((i) => (
                        <option key={i}>{i}</option>
                      ))}
                    </select>
                  </Field>
                  {m === "Create group" && (
                    <Field label="Currency">
                      <select name="currency">
                        {currencies.map((i) => (
                          <option key={i}>{i}</option>
                        ))}
                      </select>
                    </Field>
                  )}
                  <button className="primary">
                    {m === "Edit group" ? "Save changes" : "Create group"}
                  </button>
                  {m === "Edit group" && (
                    <button
                      className="red"
                      type="button"
                      onClick={() =>
                        confirm(
                          "Permanently delete this group and all its expenses for everyone?",
                        ) &&
                        run(() => act("delete", { gid: group.id }, "Groups"))
                      }
                    >
                      <Trash2 />
                      Delete group
                    </button>
                  )}
                </form>
              )}
              {m === "Invite by email" && target && (
                <EmailInvite
                  tell={tell}
                  refresh={async () => {
                    seq.current++;
                    set(await rpc("list"));
                  }}
                  group={target}
                  person={dialog.person}
                  run={run}
                  act={act}
                  modal={modal}
                />
              )}
              {m === "Members" && notice && (
                <p role="status" className="green">
                  {notice}
                </p>
              )}
              {m === "Members" && err && (
                <p role="alert" className="red">
                  {err}
                </p>
              )}
              {m === "Members" && target && (
                <>
                  <select
                    value={target.id}
                    onChange={(ev) => modal({ type: m, gid: ev.target.value })}
                  >
                    {groups.map((g) => (
                      <option value={g.id} key={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                  {owner(target) ? (
                    <AddPerson
                      key={target.id}
                      group={target}
                      run={run}
                      act={act}
                      refresh={async () => {
                        seq.current++;
                        set(await rpc("list"));
                      }}
                      tell={tell}
                    />
                  ) : (
                    <small>Only the owner can add people.</small>
                  )}
                  {target.people.map((p) => (
                    <div className="row" key={p.id}>
                      <Avatar name={p.name} />
                      <span className="grow">
                        {p.name}
                        <small>
                          {p.id === target.owner
                            ? "Owner"
                            : p.guest
                              ? p.invitedEmail
                                ? (p.token ? "Invited · " : "Expired · ") +
                                  p.invitedEmail
                                : "Guest"
                              : "Member"}
                        </small>
                      </span>
                      {owner(target) && p.guest && (
                        <>
                          <button
                            aria-label={"Invite " + p.name + " by email"}
                            title="Invite by email"
                            onClick={() =>
                              modal({
                                type: "Invite by email",
                                gid: target.id,
                                person: p.id,
                              })
                            }
                          >
                            <Mail />
                          </button>
                          {p.token && (
                            <button
                              aria-label="Copy invitation link"
                              onClick={() =>
                                run(async () => {
                                  await navigator.clipboard.writeText(
                                    location.origin + "/#join=" + p.token,
                                  );
                                  tell(
                                    "Invite copied for " +
                                      p.name +
                                      ". Share it only with them.",
                                  );
                                })
                              }
                            >
                              <Copy />
                              Copy
                            </button>
                          )}
                          <button
                            aria-label="Replace invitation"
                            onClick={() =>
                              confirm("Replace the old link with a new one?") &&
                              run(() =>
                                act(
                                  "renew",
                                  { gid: target.id, person: p.id },
                                  "stay",
                                ),
                              )
                            }
                          >
                            <RefreshCw />
                          </button>
                        </>
                      )}
                      {owner(target) && p.id !== me(target) && (
                        <button
                          aria-label="Remove member"
                          onClick={() =>
                            confirm("Remove " + p.name + "?") &&
                            run(() =>
                              act(
                                "remove",
                                { gid: target.id, person: p.id },
                                "stay",
                              ),
                            )
                          }
                        >
                          <X />
                        </button>
                      )}
                    </div>
                  ))}
                </>
              )}
              {m === "Expense details" && target && (
                <>
                  <h2>
                    {entry.title} · {money(entry.total, target.currency)}
                  </h2>
                  <p>
                    {entry.date} · {entry.category} · {entry.mode}
                  </p>
                  <p>
                    {who(target, entry.payer)} paid · Added by{" "}
                    {who(target, entry.author)}
                  </p>
                  {Object.entries(entry.parts).map(([id, v]) => (
                    <div className="row" key={id}>
                      <span className="grow">{who(target, id)}</span>
                      {money(v, target.currency)}
                    </div>
                  ))}
                  <p>{entry.note}</p>
                  {(owner(target) || entry.author === me(target)) && (
                    <div className="actions">
                      {entry.mode !== "Payment" && (
                        <button
                          className="primary"
                          onClick={() =>
                            modal({ ...dialog, type: "Edit expense" })
                          }
                        >
                          <Pencil />
                          Edit expense
                        </button>
                      )}
                      <button
                        className="red"
                        onClick={() =>
                          confirm("Delete this entry for everyone?") &&
                          run(() => act("erase", { gid: target.id, entry }))
                        }
                      >
                        <Trash2 />
                        Delete
                      </button>
                    </div>
                  )}
                </>
              )}
              {["Add expense", "Edit expense"].includes(m) && (
                <Expense {...{ groups, target, entry, modal, run, act }} />
              )}
              {m === "Simplify debts" && target && (
                <DebtPlan
                  group={target}
                  run={run}
                  act={act}
                  price={price}
                  settle={settle}
                />
              )}
              {m === "Settle up" &&
                (dialog.f ? (
                  <Payment
                    friends={friends.filter((f) => f.net)}
                    start={dialog.f}
                    run={run}
                    act={act}
                  />
                ) : (
                  <p>No outstanding balances in this currency.</p>
                ))}
            </fieldset>
            {m !== "Members" && err && (
              <p role="alert" className="red">
                {err}
              </p>
            )}
            {m !== "Members" && notice && <p className="green">{notice}</p>}
          </section>
        </div>
      )}
    </>
  );
}
async function sendInvite(payload, refresh, tell) {
  const endpoint = "/.netlify/functions/invite";
  const { data } = await db.auth.getSession();
  if (!data.session) throw Error("Sign in again.");
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + data.session.access_token,
    },
    body: JSON.stringify(payload),
  });
  const result = await response.json();
  await refresh();
  if (!result.accepted)
    throw Error(result.error || "Unable to send invitation.");
  tell("Gmail accepted the invitation for " + payload.email + ".");
}
function AddPerson({ group, run, act, refresh, tell }) {
  const [address, change] = state("");
  return (
    <form
      key={group.id}
      onSubmit={(ev) => {
        ev.preventDefault();
        const form = ev.target;
        const name = form.elements.person.value.trim();
        const email = address.trim().toLowerCase();
        run(async () => {
          if (email)
            await sendInvite({ gid: group.id, email, name }, refresh, tell);
          else await act("add", { gid: group.id, name }, "stay");
          form.reset();
          change("");
        });
      }}
    >
      <Field
        label="Email address"
        name="email"
        type="email"
        placeholder="friend@gmail.com"
        required={false}
        maxLength={254}
        value={address}
        onChange={(ev) => change(ev.target.value)}
      />
      <Field
        label="Person’s name"
        name="person"
        placeholder={address ? "Optional" : "Guest name"}
        required={!address}
        maxLength={60}
      />
      <button className="primary">
        {address ? (
          <>
            <Mail />
            Send invitation
          </>
        ) : (
          <>
            <UserPlus />
            Add person
          </>
        )}
      </button>
      <small>
        {address
          ? "They can sign in with this email and accept in Splitwisely within seven days."
          : "Enter an email to invite someone, or just a name to add a guest."}
      </small>
    </form>
  );
}
function EmailInvite({ group, person, run, act, modal, tell, refresh }) {
  const [enabled, ready] = state(null);
  const endpoint = "/.netlify/functions/invite";
  useEffect(() => {
    fetch(endpoint)
      .then((r) => r.json())
      .then((r) => ready(r.enabled === true))
      .catch(() => ready(false));
  }, []);

  const guest = group.people.find((p) => p.id === person);
  if (!guest?.guest) return <p>This spot is no longer available.</p>;
  const email = guest.invitedEmail;
  const link = location.origin + "/#join=" + guest.token;
  const subject =
    "Join " + group.name.replace(/[\r\n]/g, " ") + " on Splitwisely";
  const body =
    "Hi " +
    guest.name +
    ",\n\nJoin our group “" +
    group.name +
    "” to share expenses. Sign in with this email address and accept your invitation.\n\n" +
    link +
    "\n\nThis private link expires seven days after it was created.";
  return (
    <>
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          const email = ev.target.elements.email.value.trim().toLowerCase();
          const payload = { gid: group.id, person, email };
          const manual = ev.nativeEvent.submitter?.value === "manual";
          run(async () => {
            if (!enabled || manual) return act("email_invite", payload, "stay");
            await sendInvite(payload, refresh, tell);
          });
        }}
      >
        <Field
          type="email"
          name="email"
          label={"Email for " + guest.name}
          maxLength={254}
          defaultValue={email || ""}
        />
        <small>
          Creating an invitation replaces the previous link. Only a verified
          account with this email can accept.
        </small>
        <button className="primary" disabled={enabled === null}>
          {enabled === null
            ? "Checking email delivery…"
            : enabled
              ? "Send invitation"
              : email
                ? "Replace invitation"
                : "Create invitation"}
        </button>
        {enabled ? (
          <button value="manual" type="submit">
            Create link without sending
          </button>
        ) : (
          enabled === false && (
            <small>
              Automatic delivery is unavailable. Create a link to send from your
              email app.
            </small>
          )
        )}
      </form>
      {email && guest.token && (
        <>
          <p>
            Manual sharing options for <b>{email}</b>
          </p>
          <a
            className="primary compose"
            href={
              "mailto:" +
              encodeURIComponent(email) +
              "?subject=" +
              encodeURIComponent(subject) +
              "&body=" +
              encodeURIComponent(body)
            }
          >
            Open email app
          </a>
          <a
            className="link"
            target="_blank"
            rel="noreferrer"
            href={
              "https://mail.google.com/mail/?view=cm&fs=1&to=" +
              encodeURIComponent(email) +
              "&su=" +
              encodeURIComponent(subject) +
              "&body=" +
              encodeURIComponent(body)
            }
          >
            Compose in Gmail
          </a>
          <small>Review the draft and press Send in your email app.</small>
        </>
      )}
      <button onClick={() => modal({ type: "Members", gid: group.id })}>
        Back to members
      </button>
    </>
  );
}
function FinalStatus({ g, busy, run, act, modal, price, settle, friends }) {
  const rows = transfers(g);
  const total = rows.reduce((sum, t) => sum + t.amount, 0);
  const person = (id) => (
    <span className="party">
      <Avatar name={who(g, id)} />
      <span>{who(g, id)}</span>
    </span>
  );
  return (
    <section className="finalStatus" aria-label="Final status">
      <header>
        <div>
          <h2>Final status</h2>
          {rows.length > 0 && (
            <small aria-live="polite">
              {rows.length} {rows.length === 1 ? "payment" : "payments"} left ·{" "}
              {price(total, g.currency)} total
            </small>
          )}
        </div>
        <button
          type="button"
          role="switch"
          aria-label="Simplify debts"
          className="debtSwitch"
          disabled={busy || !owner(g)}
          aria-checked={!!g.simplify}
          onClick={() =>
            run(() =>
              act("simplify", { gid: g.id, enabled: !g.simplify }, "stay"),
            )
          }
        >
          Simplify debts
          <span />
        </button>
      </header>
      {rows.length ? (
        <table>
          <thead>
            <tr>
              <th>Payer</th>
              <th aria-label="Pays"></th>
              <th>Recipient</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ from, to, amount }) => {
              const other = from === me(g) ? to : to === me(g) ? from : null;
              const payment = other && friends.find((f) => f.id === other);
              return (
                <tr key={from + to}>
                  <td>{person(from)}</td>
                  <td>
                    <ArrowRight aria-label="pays" />
                  </td>
                  <td>{person(to)}</td>
                  <td>
                    {payment ? (
                      <button
                        className="payAmount"
                        aria-label={
                          "Settle up with " +
                          payment.name +
                          " for " +
                          price(amount, g.currency)
                        }
                        onClick={() => settle(payment)}
                      >
                        {price(amount, g.currency)}
                        <ChevronRight />
                      </button>
                    ) : (
                      price(amount, g.currency)
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <div className="groupClear">
          <CircleCheck />
          {g.entries.length
            ? "Everyone is settled up."
            : "No outstanding payments."}
        </div>
      )}
      <footer>
        <small>
          {owner(g)
            ? "Changes apply to everyone in this group."
            : "Only the group owner can change this setting."}
        </small>
        <button
          className="link"
          onClick={() => modal({ type: "Simplify debts", gid: g.id })}
        >
          Compare plans
          <ArrowRight />
        </button>
      </footer>
    </section>
  );
}
function DebtPlan({ group: g, run, act, price, settle }) {
  const original = transfers(g, false),
    simple = transfers(g, true);
  const render = (rows, title, current) => (
    <div className="debtPlan">
      <h3>
        {title} · {rows.length} {rows.length === 1 ? "payment" : "payments"}
      </h3>
      {rows.length === 0 && <small>All settled up.</small>}
      {rows.map(({ from, to, amount }) => {
        const personal = from === me(g) || to === me(g);
        const content = (
          <>
            <span className="grow">{who(g, from)}</span>
            <ArrowRight aria-label="pays" />
            <span className="grow">{who(g, to)}</span>
            <b>{price(amount, g.currency)}</b>
          </>
        );
        return current && personal ? (
          <button
            className="row"
            key={from + to}
            onClick={() =>
              settle(
                balances(g, me(g)).find((p) => p.id === from || p.id === to),
              )
            }
          >
            {content}
            <ChevronRight />
          </button>
        ) : (
          <div key={from + to} className="row">
            {content}
          </div>
        );
      })}
    </div>
  );
  return (
    <>
      <div>
        <h2>
          {g.icon} {g.name}
        </h2>
        <p>
          People who owe money pay those who are owed directly. This can change
          who you pay. Everyone’s net balance and expense history stay the same.
        </p>
      </div>
      {render(original, "Original", !g.simplify)}
      {render(simple, "Simplified", g.simplify)}
      {original.length > simple.length && (
        <strong className="green">
          {original.length - simple.length} fewer{" "}
          {original.length - simple.length === 1 ? "payment" : "payments"}
        </strong>
      )}
      <small>
        {g.simplify ? "Simplified" : "Original"} payments are active for
        everyone.{" "}
        {owner(g)
          ? "You can change this at any time."
          : "Only the group owner can change this setting."}{" "}
        No money moves automatically.
      </small>
      {owner(g) && (
        <button
          className="primary"
          onClick={() =>
            run(() => act("simplify", { gid: g.id, enabled: !g.simplify }))
          }
        >
          {g.simplify ? "Turn off simplification" : "Simplify for everyone"}
        </button>
      )}
    </>
  );
}
function Payment({ friends, start, run, act }) {
  const [id, choose] = state(start.g.id + start.id);
  const f = friends.find((x) => x.g.id + x.id === id);
  if (!f) return <p>Balance changed. Reopen to refresh.</p>;
  const { g } = f;
  return (
    <form
      onSubmit={(ev) => {
        ev.preventDefault();
        const amount = ev.target.elements.amount.value;
        run(() => {
          const total = cents(amount);
          if (!total || total > Math.abs(f.net))
            throw Error("Check payment amount");
          return act("save", {
            gid: g.id,
            entry: {
              id: uid(),
              mode: "Payment",
              title: "Settlement · " + f.name,
              category: "Payment",
              payer: f.net > 0 ? f.id : me(g),
              parts: { [f.net > 0 ? me(g) : f.id]: total },
              total,
              date: date(),
            },
          });
        });
      }}
    >
      <Field label="Balance">
        <select value={id} onChange={(e) => choose(e.target.value)}>
          {friends.map((x) => (
            <option key={x.g.id + x.id} value={x.g.id + x.id}>
              {x.name} · {x.g.name} · {money(x.net, x.g.currency)}
            </option>
          ))}
        </select>
      </Field>
      <Field
        key={id + ":" + f.net}
        label={
          (f.net > 0 ? f.name + " paid you" : "You paid " + f.name) +
          " (" +
          g.currency +
          ")"
        }
        type="number"
        name="amount"
        step=".01"
        min=".01"
        max={Math.abs(f.net) / 100}
        defaultValue={Math.abs(f.net) / 100}
      />
      <small>
        This records a payment already made. No money will be transferred.
      </small>
      <button className="primary">Record payment</button>
    </form>
  );
}
function Expense({ groups, target, entry, modal, run, act }) {
  const [id, choose] = state((target || groups[0])?.id),
    g = groups.find((x) => x.id === id);
  const [mode, change] = state(entry?.mode || "Equal"),
    [amount, setAmount] = state(entry ? entry.total / 100 : ""),
    [weights, set] = state(entry?.weights || all(g));
  function all(g) {
    if (!g) return {};
    return Object.fromEntries(g.people.map((p) => [p.id, 1]));
  }
  if (!g) return <p>This group is no longer available.</p>;
  let parts = {},
    message = "";
  try {
    parts = split(cents(amount || 0), mode, weights);
  } catch (e) {
    message = e.message;
  }
  return (
    <form
      onSubmit={(ev) => {
        ev.preventDefault();
        const d = Object.fromEntries(new FormData(ev.target));
        run(() => {
          if (message) throw Error(message);
          return act("save", {
            gid: id,
            entry: {
              ...entry,
              ...d,
              id: entry?.id || uid(),
              total: cents(amount),
              mode,
              weights,
              parts,
            },
          });
        });
      }}
    >
      <Field label="Group">
        <select
          disabled={!!entry}
          value={id}
          onChange={(e) => {
            choose(e.target.value);
            set(all(groups.find((x) => x.id === e.target.value)));
            change("Equal");
          }}
        >
          {groups.map((x) => (
            <option value={x.id} key={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </Field>
      <Field
        label="Description"
        placeholder="What was it for?"
        name="title"
        maxLength={100}
        pattern=".*\S.*"
        defaultValue={entry?.title}
      />
      <div className="pair">
        <Field
          type="number"
          min=".01"
          step=".01"
          label={"Amount (" + g.currency + ")"}
          placeholder="0.00"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <Field
          label="Date"
          name="date"
          type="date"
          defaultValue={entry?.date || date()}
        />
      </div>
      <div className="pair">
        <Field label="Paid by">
          <select key={id} name="payer" defaultValue={entry?.payer || me(g)}>
            {g.people.map((p) => (
              <option key={p.id} value={p.id}>
                {who(g, p.id)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Category">
          <select name="category" defaultValue={entry?.category}>
            {Object.keys(categories)
              .slice(0, -1)
              .map((k) => (
                <option key={k}>{k}</option>
              ))}
          </select>
        </Field>
      </div>
      <Field label="Split method">
        <select
          value={mode}
          onChange={(e) => {
            change(e.target.value);
            set(
              Object.fromEntries(
                Object.keys(weights).map((k) => [
                  k,
                  e.target.value === "Shares" ? 1 : "",
                ]),
              ),
            );
          }}
        >
          {["Equal", "Dutch", "Percent", "Shares"].map((k, i) => (
            <option key={k} value={k}>
              {
                [
                  "Equally",
                  "Dutch · exact amounts",
                  "By percentage",
                  "By shares",
                ][i]
              }
            </option>
          ))}
        </select>
      </Field>
      <div>
        {g.people.map((p) => (
          <div className="participant" key={p.id}>
            <label>
              <input
                type="checkbox"
                checked={p.id in weights}
                onChange={(ev) => {
                  const next = { ...weights };
                  if (ev.target.checked)
                    next[p.id] = mode === "Shares" ? 1 : "";
                  else delete next[p.id];
                  set(next);
                }}
              />
              {who(g, p.id)}
            </label>
            {p.id in weights && mode !== "Equal" && (
              <input
                aria-label={p.name}
                type="number"
                min="0"
                step=".01"
                value={typeof weights[p.id] === "object" ? "" : weights[p.id]}
                onChange={(e) => set({ ...weights, [p.id]: e.target.value })}
              />
            )}
            {parts[p.id] != null && (
              <small>{money(parts[p.id], g.currency)}</small>
            )}
          </div>
        ))}
        {message && amount && <small>{message}</small>}
        {g.people.length === 1 && (
          <button
            type="button"
            className="link"
            onClick={() => modal({ type: "Members", gid: id })}
          >
            Add people before splitting
          </button>
        )}
      </div>
      <Field
        label="Notes (optional)"
        required={false}
        maxLength={500}
        name="note"
        defaultValue={entry?.note || ""}
      />
      <button className="primary">Save expense</button>
    </form>
  );
}
createRoot(document.getElementById("root")).render(<App />);
