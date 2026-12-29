import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import {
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
  LogIn,
  RefreshCw,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "./style.css";
import { sample, split, cents, date, balances } from "./ledger";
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
const me = (g) => g.me || "p0";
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
function local(groups, op, d) {
  const g = groups.find((x) => x.id === d.gid);
  if (op === "create") {
    groups.unshift({
      id: uid(),
      people: [{ id: "p0", name: d.myName }],
      owner: "p0",
      entries: [],
      ...d,
    });
    return groups[0].id;
  }
  if (op === "delete") groups.splice(groups.indexOf(g), 1);
  if (op === "rename") Object.assign(g, { name: d.name, icon: d.icon });
  if (op === "add") g.people.push({ name: d.name, id: uid(), guest: true });
  if (op === "remove") {
    if (
      g.entries.some(
        (e) =>
          e.author === d.person || e.payer === d.person || d.person in e.parts,
      )
    )
      throw Error("This person has expense history.");
    g.people = g.people.filter((p) => p.id !== d.person);
  }
  if (op === "save" || op === "erase") {
    g.entries = g.entries.filter((e) => e.id !== d.entry.id);
    if (op === "save") g.entries.unshift({ ...d.entry, author: "p0" });
  }
  return d.gid;
}
async function rpc(op, data = {}) {
  const result = await db.rpc("splitwisely_api", { op, data });
  if (result.error) throw result.error;
  return result.data;
}
function App() {
  const [session, setSession] = state(null),
    [groups, set] = state(
      () => JSON.parse(localStorage.demo || "null") || sample(),
    ),
    [page, go] = state("Overview"),
    [dialog, open] = state(sessionStorage.invite ? "Sign in" : ""),
    [err, error] = state(""),
    [busy, wait] = state(false),
    [menu, show] = state(false),
    [cur, currency] = state("INR"),
    [q, search] = state(""),
    [hidden, hide] = state(false),
    [notice, tell] = state("");
  const demo = !session,
    name = demo
      ? "Alex Morgan"
      : String(
          session.user.user_metadata?.display_name ||
            session.user.email?.split("@")[0] ||
            "Member",
        );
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
        set(JSON.parse(localStorage.demo || "null") || sample());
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
        const rows = await rpc("list");
        if (active && seq.current === v) {
          set(rows);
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
    let id;
    if (demo) {
      const copy = structuredClone(groups);
      id = local(copy, op, data);
      localStorage.demo = JSON.stringify(copy);
      set(copy);
    } else {
      id = await rpc(op, data);
      if (op === "join") {
        delete sessionStorage.invite;
        history.replaceState({}, "", location.pathname);
      }
      seq.current++;
      set(await rpc("list"));
    }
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
  const m = typeof dialog === "string" ? dialog : dialog.type;
  const target = dialog.gid ? groups.find((g) => g.id === dialog.gid) : group;
  const entry = dialog.e;
  const add = () =>
    modal(
      groups.length ? { type: "Add expense", gid: group?.id } : "Create group",
    );
  const settle = (f) => modal({ type: "Settle up", f: f || active[0] });
  const invite = () =>
    modal(
      demo ? "Sign in" : { type: "Members", gid: group?.id || groups[0]?.id },
    );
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
        <small>{demo ? "Demo account" : "My account"}</small>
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
        <h2>{page === "Friends" ? "All friends" : "Balances"}</h2>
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
              <small>{f.g.name}</small>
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
      {!active.length && page !== "Friends" && <p>All settled up.</p>}
      {(!group || owner(group)) && (
        <button
          className="wide soft"
          onClick={() =>
            groups.length
              ? modal({ type: "Members", gid: group?.id || groups[0].id })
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
      <div className="mobile">
        <button aria-label="Menu" onClick={() => show(true)}>
          <Menu />
        </button>
        {brand}
        <button
          className="link"
          onClick={() => modal(demo ? "Sign in" : "Settings")}
        >
          {demo ? "Sign in" : <Settings />}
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
        <div className="bottom">
          {demo && (
            <button className="soft wide" onClick={invite}>
              <LogIn /> Sign in / Sign up
            </button>
          )}
          {account}
        </div>
      </aside>
      <main>
        <div className="wrap">
          <header className="heading">
            <h1>{group ? group.icon + " " + group.name : page}</h1>
            <div className="actions">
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
          {demo && (
            <div className="demo">
              Demo workspace ·{" "}
              <button className="link" onClick={invite}>
                Sign in to share bills
              </button>
            </div>
          )}
          {!groups.length && (
            <section>
              <h2>Start your first group</h2>
              <p>
                Add your housemates, travel buddies or friends to split a bill.
              </p>
              <button className="primary" onClick={() => modal("Create group")}>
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
      {m && (
        <div
          className="shade center"
          onMouseDown={(ev) => {
            if (ev.target === ev.currentTarget && !busy) modal("");
          }}
        >
          <section role="dialog" aria-label={m} key={m}>
            <header>
              <h2>{m}</h2>
              <button
                disabled={busy}
                aria-label="Close"
                onClick={() => modal("")}
              >
                <X />
              </button>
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
                        throw Error(
                          "Supabase is not connected yet. Use the demo workspace on this device.",
                        );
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
                    Accept this invitation as {session?.user.email}? You’ll use
                    the name and balance assigned by the group owner.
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
                  <p>
                    {demo
                      ? "Demo changes are saved in this browser. Sign in for a separate shared workspace."
                      : session.user.email}
                  </p>
                  {demo ? (
                    <>
                      <button className="primary" onClick={invite}>
                        Sign in
                      </button>
                      <button
                        onClick={() => {
                          if (
                            confirm("Replace demo changes with sample data?")
                          ) {
                            delete localStorage.demo;
                            location.reload();
                          }
                        }}
                      >
                        Reset demo
                      </button>
                    </>
                  ) : (
                    <>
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
                  {target.people.map((p) => (
                    <div className="row" key={p.id}>
                      <Avatar name={p.name} />
                      <span className="grow">
                        {p.name}
                        <small>
                          {p.id === target.owner
                            ? "Owner"
                            : p.guest
                              ? "Guest"
                              : "Member"}
                        </small>
                      </span>
                      {owner(target) &&
                        p.guest &&
                        (demo ? (
                          <button className="link" onClick={invite}>
                            Sign in to invite
                          </button>
                        ) : (
                          <>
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
                                Invite
                              </button>
                            )}
                            <button
                              aria-label="Replace invitation"
                              onClick={() =>
                                confirm(
                                  "Replace the old link with a new one?",
                                ) &&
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
                        ))}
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
                  {owner(target) ? (
                    <form
                      onSubmit={(ev) => {
                        ev.preventDefault();
                        const form = ev.target;
                        run(async () => {
                          await act(
                            "add",
                            {
                              gid: target.id,
                              name: form.elements.person.value.trim(),
                            },
                            "stay",
                          );
                          form.reset();
                        });
                      }}
                    >
                      <Field
                        label="Person’s name"
                        name="person"
                        maxLength={60}
                        pattern=".*\S.*"
                      />
                      <button className="primary">
                        <UserPlus />
                        Add person
                      </button>
                      <small>
                        {demo
                          ? "Demo people stay on this device. Sign in to share a real group."
                          : "Add a name, then copy their private invitation. Whoever accepts it first gets this person’s balance and group access. Links expire in 7 days."}
                      </small>
                    </form>
                  ) : (
                    <p>Only the owner can add people.</p>
                  )}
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
            {err && (
              <p role="alert" className="red">
                {err}
              </p>
            )}
            {notice && <p className="green">{notice}</p>}
          </section>
        </div>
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
        key={id}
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
