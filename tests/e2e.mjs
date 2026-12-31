// Drives a running SPARK like a real group: one host screen, three phones.
// Usage: BASE=http://localhost:3000 node tests/e2e.mjs [screenshot-dir]
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const BASE = process.env.BASE ?? "http://localhost:3000";
const shots = process.argv[2];
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? "chrome" });
const errors = [];
const offline = new Set(); // pages whose network we cut on purpose: failed prefetches there are expected
const open = async (viewport, extra = {}) => {
  const page = await (await browser.newContext({ viewport, ...extra })).newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => errors.push(`${page.url()} ${e.message}`));
  page.on("console", (m) => m.type() === "error" && !offline.has(page) && !/status of (4\d\d)/.test(m.text()) && errors.push(`${page.url()} ${m.text()}`));
  return page;
};
const desk = { width: 1440, height: 900 }, phone = { width: 390, height: 844 };
const shot = (p, name, fullPage = false) => shots && p.screenshot({ path: `${shots}/${name}.png`, fullPage });
const noOverflow = async (p, name) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `horizontal overflow: ${name}`);

async function pages() {
  await Promise.all([["", "home"], ["sessions", "sessions"], ["activities?theme=faith", "library"], ["kids", "kids"], ["activity/quran-challenge", "activity"], ["join", "join"]].map(async ([path, name]) => {
    for (const [v, tag] of [[desk, "d"], [phone, "m"]]) {
      const p = await open(v);
      await p.goto(`${BASE}/${path}`, { waitUntil: "networkidle" });
      await noOverflow(p, `${name} ${tag}`);
      await shot(p, `${name}-${tag}`, true);
      await p.context().close();
    }
  }));
}

async function live() {
  const host = await open(desk);
  await host.goto(BASE);
  await host.fill("#brief", "عندي 20 موظف و20 دقيقة نريد مسابقة معلومات بالهواتف");
  await host.getByRole("heading", { name: /جلسة معرفة، 20 دقيقة/ }).waitFor();
  await host.goto(`${BASE}/activity/quick-quiz`);
  await host.getByRole("button", { name: "ابدأ النشاط" }).click();
  await host.waitForURL(/host\/\d{6}/);
  const code = host.url().match(/\d{6}$/)[0];

  const wrong = await open(phone);
  await wrong.goto(`${BASE}/join?code=000001`);
  await wrong.fill("#name", "تائه");
  await wrong.getByRole("button", { name: "ادخل" }).click();
  await wrong.getByRole("alert").filter({ hasText: "لا توجد غرفة" }).waitFor();

  const phones = await Promise.all(["نور", "ليث", "نور"].map(async (name, i) => {
    const p = await open(phone);
    await p.goto(`${BASE}/join?code=${code}`);
    await p.fill("#name", name);
    if (!i) await shot(p, "join-code");
    await p.getByRole("button", { name: "ادخل" }).click();
    await p.getByText("أنت معنا").waitFor();
    return p;
  }));
  await host.getByText("انضم 3 مشاركين").waitFor();
  await host.getByText("نور 2").waitFor();
  await shot(host, "live-lobby");
  await host.getByRole("button", { name: "ابدأ النشاط" }).click();
  await host.getByText("استعدوا").waitFor();
  await shot(host, "live-countdown");
  await host.getByText(/الجولة 1 من/).waitFor();
  await phones[0].getByRole("timer").waitFor();
  await phones[0].locator("main button").first().waitFor();
  await shot(host, "live-round");
  await shot(phones[0], "phone-round");
  await phones[0].reload();
  await phones[0].locator("main button").first().waitFor();
  await Promise.all(phones.map((p, i) => p.locator("main button").nth(i).click()));
  await host.getByRole("button", { name: "الجولة التالية" }).waitFor({ timeout: 8000 });
  await phones[0].getByText(/أصبت!|ليست هذه المرة/).waitFor();
  await shot(host, "live-results");
  await shot(phones[0], "phone-results");
  await noOverflow(host, "results");
  await host.reload();
  await host.getByRole("button", { name: "الجولة التالية" }).waitFor();
  await host.getByRole("button", { name: "أنقذني" }).click();
  await shot(host, "live-rescue");
  await host.keyboard.press("Escape");
  await host.getByRole("button", { name: "إنهاء" }).click();
  await host.getByRole("button", { name: "أنهِ الجلسة" }).click();
  await phones[1].getByText("شكراً ليث").waitFor();
  await host.getByRole("link", { name: "تقرير الجلسة" }).click();
  await host.getByText("3 مشاركين").waitFor();
  await host.getByText("100%").first().waitFor();
  await shot(host, "report", true);

  const hijack = await fetch(`${BASE}/api/rooms/${code}`, { method: "POST", body: JSON.stringify({ op: { type: "end" }, opId: "x" }) });
  assert.equal(hijack.status, 403);
}

async function phoneFree() {
  const p = await open({ width: 1280, height: 800 });
  await p.goto(BASE);
  await p.fill("#brief", "15 متطوعاً و20 دقيقة تعاون بدون هواتف");
  await p.getByRole("button", { name: "ابدأ الجلسة" }).click();
  await p.waitForURL(/host\/local-/);
  offline.add(p);
  await p.context().setOffline(true); // the hall has no internet
  await shot(p, "free-lobby");
  await p.getByRole("button", { name: "ابدأ الجلسة" }).click();
  await p.getByText("خطوات التنفيذ").waitFor();
  await shot(p, "free-stage");
  await p.getByRole("button", { name: "ضاق الوقت" }).click();
  await p.getByRole("button", { name: "5", exact: true }).click();
  await p.getByRole("status").filter({ hasText: "أعدنا توزيع" }).waitFor();
  await p.getByRole("button", { name: "أنهينا النشاط" }).click();
  await p.getByText("نغيّر الإيقاع").waitFor();
  await shot(p, "free-next");
  const m = await open(phone);
  await m.goto(`${BASE}/demo`);
  await m.context().close();
}

async function demo() {
  const p = await open(desk);
  await p.goto(`${BASE}/demo`);
  await p.getByText("انضم 10 مشاركين").waitFor();
  await p.getByRole("button", { name: "ابدأ الجلسة" }).click();
  const mine = p.getByRole("region", { name: "هاتفك" });
  await mine.locator("main button").first().click();
  await p.waitForTimeout(2500);
  await shot(p, "demo-round");
  await p.getByRole("button", { name: /الجولة التالية|أنهِ النشاط/ }).waitFor();
  await p.waitForTimeout(800);
  await shot(p, "demo-results");
}

const results = await Promise.allSettled(Object.entries({ pages, live, phoneFree, demo }).map(async ([n, f]) => {
  const t = Date.now();
  try { await f(); console.log(`ok   ${n} ${Date.now() - t}ms`); } catch (e) { console.log(`FAIL ${n}: ${e.message}`); throw e; }
}));
await browser.close();
if (errors.length) console.log("page errors:\n" + [...new Set(errors)].join("\n"));
process.exit(results.some((r) => r.status === "rejected") || errors.length ? 1 : 0);
