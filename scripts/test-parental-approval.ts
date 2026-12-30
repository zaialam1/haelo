/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-require-imports */
/**
 * Regression test for the loop after parental approval. Runs the real server
 * actions, pages, and flow component against an in-memory database.
 */
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import Module from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

process.env.ELIGIBILITY_COOKIE_SECRET = "test-secret";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.invalid";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";

const DAY = 86_400_000;
const iso = (ms: number) => new Date(Date.now() + ms).toISOString();
const hash = (t: string) => createHash("sha256").update(t.trim()).digest("hex");
const tickets: any[] = [];
const teen = new Map<string, string>(), parent = new Map<string, string>();
let jar = teen;
let user: any = null;
let profile = "unverified";
let mail = "";
let dbDown = false;
let sent: any;
let realEmail = false;
const eligible = (s: string) => s === "parent_approved" || s === "cleared_18_plus";

function rpc(name: string, a: any = {}) {
  const ok = (data: any) => ({ data, error: null });
  const byToken = (t: string) => tickets.find((r) => r.token_hash === hash(t));
  const byParent = () => tickets.find((r) => r.parent_token_hash === hash(a.p_parent_token));
  switch (name) {
    case "hash_eligibility_token": return ok(hash(a.token));
    case "create_eligibility_ticket": {
      const token = randomBytes(32).toString("hex"), adult = a.p_birth_year < 2000;
      const row = { id: String(tickets.length), token_hash: hash(token), status: adult ? "cleared_18_plus" : "awaiting_parent",
        age_band: adult ? "18_plus" : "13_17", birth_year: a.p_birth_year, birth_month: a.p_birth_month, expires_at: iso(14 * DAY),
        attached_user_id: null, parent_email: null, parent_token_expires_at: null, approved_at: null };
      tickets.push(row);
      return ok({ ok: true, token, status: row.status, age_band: row.age_band, practice_eligible: adult });
    }
    case "inspect_eligibility_parent_token": return ok({ ok: Boolean(byParent()) });
    case "approve_eligibility_parent_token": {
      const r = byParent();
      if (!r) return ok({ ok: false });
      if (Date.parse(r.parent_token_expires_at) <= Date.now()) return ok({ ok: false, error: "expired" });
      Object.assign(r, { status: "parent_approved", approved_at: iso(0) });
      return ok({ ok: true });
    }
    case "bind_signup_eligibility_ticket": byToken(a.p_token).attached_user_id = a.p_user_id; return ok({ ok: true });
    case "apply_bound_signup_eligibility": {
      const r = tickets.find((t) => t.attached_user_id === user.id);
      if (r) profile = r.status;
      return ok({ ok: Boolean(r), practice_eligible: eligible(profile) });
    }
    case "attach_eligibility_ticket": return ok({ ok: false });
    case "get_own_eligibility": return ok({ ok: true, status: profile, age_band: "13_17", practice_eligible: eligible(profile) });
  }
  throw new Error(`unexpected rpc ${name}`);
}

function from() {
  const where: [string, any][] = [];
  let patch: any;
  const rows = () => tickets.filter((r) => where.every(([k, v]) => r[k] === v));
  const q: any = {
    select: () => q,
    update: (p: any) => ((patch = p), q),
    eq: (k: string, v: any) => (where.push([k, v]), q),
    maybeSingle: async () => (dbDown ? { data: null, error: {} } : { data: rows()[0] ?? null, error: null }),
    then: (f: any) => { rows().forEach((r) => Object.assign(r, patch)); return Promise.resolve({ error: null }).then(f); },
  };
  return q;
}
const client = { from, rpc: async (n: string, a: any) => rpc(n, a), auth: { getUser: async () => ({ data: { user } }), admin: { getUserById: async () => ({ data: { user: { email_confirmed_at: confirmedAt, ...guest } } }) } } };
let confirmedAt: string | null = null;
let guest: any = {};
const stub = () => null;
const mocks: [RegExp, any][] = [
  [/^next\/headers$/, { cookies: async () => ({ get: (k: string) => (jar.has(k) ? { value: jar.get(k) } : undefined), set: (k: string, v: string) => jar.set(k, v) }) }],
  [/^next\/navigation$/, { redirect: (to: string) => { throw Object.assign(new Error("redirect"), { to }); }, useRouter: () => ({}), usePathname: () => "/" }],
  [/^@supabase\/supabase-js$/, { createClient: () => client }],
  [/supabase\/server(\.ts)?$/, { createClient: async () => client }],
  [/supabase\/admin(\.ts)?$/, { createAdminClient: () => client }],
  [/security\/rateLimit(\.ts)?$/, { clientIp: async () => "ip", consumeRateLimit: async () => true, RATE_LIMIT_MESSAGE: "" }],
  [/(^\.\/|eligibility\/)email(\.ts)?$/, { resolvePublicOrigin: () => "https://halo.test", sendParentApprovalEmail: async (i: any) => ((mail = i.approveUrl), { ok: true }) }],
  [/guardian\/change(\.ts)?$/, { guardianChangeState: async () => null, guardianOfRecord: async () => null, sameInbox: () => false, sendApprovalConfirmation: async () => {} }],
  [/email\/resend(\.ts)?$/, { sendTransactionalEmail: async (i: any) => ((sent = i), { ok: true }) }],
  [/profiles\/actions(\.ts)?$/, { claimPendingUsernameFromMetadataAction: async () => {} }],
  [/profiles\/data(\.ts)?$/, { getOwnProfile: async () => ({ usernameNormalized: "teen" }) }],
  [/(HaloLogo|ThemeIconToggle|TransitionLink|AuthShell|SignupForm)(\.tsx)?$/, new Proxy({ __esModule: true }, { get: (t: any, k) => (k in t ? t[k] : stub) })],
];
const M = Module as any, load = M._load;
M._load = function (req: string, ...rest: any[]) {
  const hit = mocks.find(([re]) => re.test(req) && !(realEmail && re.test("./email")));
  return hit ? hit[1] : load.call(this, req, ...rest);
};

const actions = require("../src/lib/eligibility/actions");
const { bindSignupEligibilityTicket } = require("../src/lib/eligibility/carryForward");
const { resolvePostAuthPathAction } = require("../src/lib/auth/postAuth");
const { EligibilityFlow } = require("../src/components/eligibility/EligibilityFlow");
const EligibilityPage = require("../src/app/eligibility/page").default;
const SignupPage = require("../src/app/signup/page").default;
const ApprovePage = require("../src/app/eligibility/approve/page").default;
realEmail = true;
const { sendParentApprovalEmail } = require("../src/lib/eligibility/email");
realEmail = false;

async function visit(page: () => Promise<any>) {
  try { return { props: (await page()).props }; } catch (e: any) { if (e.to) return { to: e.to }; throw e; }
}
const open = (next?: string) => visit(() => EligibilityPage({ searchParams: Promise.resolve({ next }) }));
const render = (props: any) => renderToStaticMarkup(createElement(EligibilityFlow, props));
const screen = (birthYear = 2012) => actions.submitBirthScreenAction({ birthMonth: 3, birthYear });
async function approve() {
  jar = parent;
  const r = await actions.approveParentTokenAction(new URL(mail).searchParams.get("token"));
  assert.equal(parent.size, 0, "the parent's browser gets no ticket");
  jar = teen;
  return r;
}

(async () => {
  assert.equal((await visit(SignupPage)).to, "/eligibility?next=/signup");
  const first = await screen();
  assert.equal(first.status, "awaiting_parent");
  assert.ok(!first.resumed);
  assert.doesNotMatch(render({ initialStatus: "unverified" }), /earlier registration/);
  const kept = await screen(1990);
  assert.deepEqual([kept.status, kept.resumed], ["awaiting_parent", true], "a minor answer can't be replaced");
  tickets[0].expires_at = iso(DAY);
  assert.ok((await actions.requestParentPermissionAction({ parentEmail: "guardian@example.com" })).ok);
  assert.ok(Date.parse(tickets[0].expires_at) > Date.parse(tickets[0].parent_token_expires_at), "ticket outlives the link");

  const waiting = (await open("/signup")).props;
  assert.match(render(waiting), /Check approval status/);
  for (const initialStatus of ["awaiting_parent", "blocked_under_13"]) {
    const again = render({ initialStatus });
    assert.match(again, /Continuing an earlier registration/);
    assert.match(again, /Sharing this device/);
    assert.doesNotMatch(again, /<select|next=\/signup|different account/);
  }
  assert.doesNotMatch(render({ initialStatus: "awaiting_parent", signedIn: true }), /earlier registration/);
  assert.equal((await actions.refreshEligibilityStatusAction()).practiceEligible, false);
  assert.ok((await visit(SignupPage)).to, "signup stays closed before approval");

  const link = tickets[0].parent_token_expires_at;
  tickets[0].parent_token_expires_at = iso(-1000);
  assert.equal((await approve()).ok, false);
  assert.equal((await actions.refreshEligibilityStatusAction()).request, "lapsed");
  tickets[0].parent_token_expires_at = link;

  await sendParentApprovalEmail({ parentEmail: "guardian@example.com", approveUrl: mail });
  assert.equal(/<a href="([^"]+)"[^>]*>\s*Approve\s*<\/a>/.exec(sent.html)?.[1], mail);
  for (const body of [sent.html, sent.text]) {
    assert.ok(body.includes(mail));
    assert.match(body, /build confidence/);
    assert.match(body, /aged 13 to 17/);
    assert.match(body, /Confirm permission/);
    assert.match(body, /not therapy, diagnosis, or emergency care/);
  }
  const opened = renderToStaticMarkup(await ApprovePage({ searchParams: Promise.resolve({ token: new URL(mail).searchParams.get("token") }) }));
  assert.match(opened, /Confirm permission/);
  assert.equal(tickets[0].status, "awaiting_parent", "opening the link grants nothing");

  assert.ok((await approve()).ok);
  const checked = await actions.refreshEligibilityStatusAction();
  assert.deepEqual([checked.status, checked.practiceEligible], ["parent_approved", true]);
  assert.equal(waiting.approvedPath, "/signup");

  // The original bug: an approved status rendered the birth form.
  const html = render({ initialStatus: "parent_approved", approvedPath: "/signup" });
  assert.doesNotMatch(html, /When were you born/);
  assert.match(html, /href="\/signup"/);

  assert.equal((await open()).to, "/signup", "refresh continues to signup");
  assert.equal((await open("/try")).to, "/signup");
  assert.equal((await open("/login")).to, "/login");
  assert.ok((await visit(SignupPage)).props, "signup opens after approval");
  const { continuesEarlierCheck } = require("../src/lib/eligibility/flow");
  const active = (status: string) => ({ kind: "active", status, eligible: true });
  assert.equal(continuesEarlierCheck(active("parent_approved"), null), "approved");
  assert.equal(continuesEarlierCheck(active("cleared_18_plus"), iso(0)), null);
  assert.equal(continuesEarlierCheck(active("cleared_18_plus"), iso(-DAY)), "adult");
  assert.equal((await screen(1990)).status, "parent_approved");
  assert.equal(tickets.length, 1, "answering again can't replace an approval");

  const saved = { ...tickets[0] };
  tickets[0].approved_at = null;
  assert.ok((await visit(SignupPage)).to, "an approval without a timestamp is refused");
  Object.assign(tickets[0], saved, { expires_at: iso(-1000) });
  assert.ok((await visit(SignupPage)).to, "an expired approval is refused");
  assert.equal((await open()).props.initialStatus, "expired");
  Object.assign(tickets[0], saved, { status: "awaiting_parent", approved_at: null });
  assert.ok((await visit(SignupPage)).to, "a withdrawn approval is refused");
  Object.assign(tickets[0], saved);
  dbDown = true;
  assert.ok((await visit(SignupPage)).to, "a failed lookup keeps signup closed");
  assert.equal((await open()).props.initialStatus, "unavailable");
  dbDown = false;

  assert.ok(await bindSignupEligibilityTicket("u1"));
  assert.equal((await open()).props.initialStatus, "used");
  assert.match(render((await open()).props), /Check your email/);
  guest = { is_anonymous: true };
  assert.equal((await open()).props.initialStatus, "unverified");
  guest = { is_anonymous: true, new_email: "a@b.c" };
  assert.match(render((await open()).props), /Check your email/);
  guest = {};
  confirmedAt = iso(0);
  assert.match(render((await open()).props), /You already have an account/);
  assert.ok((await visit(SignupPage)).to, "a used approval can't open signup again");

  // Confirmation in another browser, then a later login.
  jar = new Map();
  user = { id: "u1", email_confirmed_at: iso(0) };
  assert.equal(await resolvePostAuthPathAction("/home"), "/home");
  assert.equal(profile, "parent_approved");
  assert.equal((await open()).to, "/home");
  assert.equal((await open("/signup")).to, "/home");
  console.log("parental approval tests passed");
})().catch((e) => { console.error(e); process.exit(1); });
