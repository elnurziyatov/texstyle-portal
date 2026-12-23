const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { spawn, execFileSync } = require("node:child_process");
const { mkdtempSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");

const PORT = 3999;
const URL_BASE = `http://127.0.0.1:${PORT}`;
const root = path.join(__dirname, "..");
const env = {
  ...process.env,
  PORT,
  DATA_DIR: mkdtempSync(path.join(tmpdir(), "texstyle-")),
  DEMO_PASSWORD: "demo-pass",
  ADMIN_PASSWORD: "admin-pass"
};
let server;

const post = (url, body, cookie = "") => fetch(URL_BASE + url, {
  method: "POST", redirect: "manual", headers: { cookie }, body: new URLSearchParams(body)
});
const get = (url, cookie = "") => fetch(URL_BASE + url, { redirect: "manual", headers: { cookie } });
const login = async (email, password, next = "/dashboard") => {
  const res = await post("/login", { email, password, next });
  return { res, cookie: (res.headers.get("set-cookie") || "").split(";")[0] };
};

before(async () => {
  execFileSync(process.execPath, ["db/seed.js"], { cwd: root, env });
  server = spawn(process.execPath, ["server.js"], { cwd: root, env, stdio: "ignore" });
  for (let i = 0; i < 50; i++) {
    try { await get("/health"); return; } catch { await new Promise(r => setTimeout(r, 100)); }
  }
  throw new Error("server did not start");
});
after(() => server.kill());

test("health check answers", async () => {
  assert.equal((await get("/health")).status, 200);
});

test("the API lists the seeded products", async () => {
  const text = await (await get("/api/products")).text();
  assert.match(text, /MW-TEE-01/);
});

test("a visitor is sent to the login page", async () => {
  const res = await get("/dashboard");
  assert.equal(res.status, 302);
  assert.match(res.headers.get("location"), /^\/login/);
});

test("a wrong password is refused", async () => {
  assert.equal((await login("demo@retailer.co.uk", "nope")).res.status, 401);
});

test("a retailer cannot open the warehouse panel, an admin can", async () => {
  const retailer = await login("demo@retailer.co.uk", "demo-pass");
  assert.equal((await get("/admin", retailer.cookie)).status, 403);
  const admin = await login("admin@texstyle.co.uk", "admin-pass");
  assert.equal((await get("/admin", admin.cookie)).status, 200);
});

test("login never redirects to another site", async () => {
  for (const next of ["https://evil.example", "//evil.example", "/\\evil.example"]) {
    const { res } = await login("demo@retailer.co.uk", "demo-pass", next);
    assert.equal(res.headers.get("location"), "/dashboard");
  }
  const { res } = await login("demo@retailer.co.uk", "demo-pass", "/orders/1");
  assert.equal(res.headers.get("location"), "/orders/1");
});

test("an order lowers the stock", async () => {
  const { cookie } = await login("demo@retailer.co.uk", "demo-pass");
  const stock = async () => (await (await get("/api/stock/MW-TEE-01")).json());
  const before = JSON.stringify(await stock());
  await post("/cart/add", { productId: "1", qty: "2" }, cookie);
  const res = await post("/checkout", {}, cookie);
  assert.equal(res.status, 302);
  assert.notEqual(JSON.stringify(await stock()), before);
});
