import { readFileSync } from "node:fs";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";
import { ModuleKind, ScriptTarget, transpileModule } from "typescript";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

let delivered: { subject: string; html: string; reply_to: string } | undefined;
const provider = vi.fn(async (request: Request) => {
  const body = await request.json() as NonNullable<typeof delivered>;
  delivered = body;
  return body.subject.endsWith("Delivery refused")
    ? Response.json({ message: "Private provider detail" }, { status: 422 })
    : Response.json({ id: "test-delivery" });
});
const form = {
  name: "Student",
  email: "student@example.test",
  category: "General Enquiry",
  subject: "My notes",
  message: "Can I have help with <b>this chapter</b>?",
};

let runtime: Miniflare;
let origin: string;
beforeAll(async () => {
  const source = readFileSync(new URL("../../worker/index.ts", import.meta.url), "utf8");
  const { outputText } = transpileModule(source, {
    compilerOptions: { module: ModuleKind.ESNext, target: ScriptTarget.ES2022 },
  });
  runtime = new Miniflare(convertV4MiniflareOptions({
    compatibilityDate: "2026-12-06",
    modules: true,
    script: outputText,
    bindings: { CONTACT_MODE: "test", CONTACT_FROM: "notes@example.test", CONTACT_EMAIL: "inbox@example.test" },
    serviceBindings: { RESEND_TEST: provider },
  }));
  origin = (await runtime.ready).origin;
}, 20_000);
afterAll(async () => runtime?.dispose());

function post(body: string, headers: Record<string, string> = { "Content-Type": "application/json" }) {
  return fetch(origin + "/api/contact", { method: "POST", headers, body });
}

describe("Contact Worker over HTTP", () => {
  it("returns 405 without a body and preserves the query on the 308 API redirect", async () => {
    const invalidMethod = await fetch(origin + "/api/contact");
    expect(invalidMethod.status).toBe(405);
    expect(invalidMethod.headers.get("allow")).toBe("POST");
    expect(await invalidMethod.text()).toBe("");
    const redirect = await fetch(origin + "/api/contact/?source=notes", { redirect: "manual" });
    expect(redirect.status).toBe(308);
    expect(new URL(redirect.headers.get("location")!).search).toBe("?source=notes");
  });

  it("rejects malformed, oversized, non-JSON and cross-origin bodies before delivery", async () => {
    const initialCalls = provider.mock.calls.length;
    expect((await post("{")).status).toBe(400);
    expect((await post(JSON.stringify({ ...form, name: [] }))).status).toBe(400);
    expect((await post(JSON.stringify({ ...form, pageUrl: "mailto:someone@example.test" }))).status).toBe(400);
    expect((await post(JSON.stringify({ ...form, message: "a".repeat(25 * 1024) }))).status).toBe(413);
    expect((await post("text", { "Content-Type": "text/plain" })).status).toBe(415);
    expect((await post(JSON.stringify(form), {
      "Content-Type": "application/json", Origin: "https://elsewhere.example.test",
    })).status).toBe(403);
    expect(provider.mock.calls).toHaveLength(initialCalls);
  });

  it("delivers a valid request to the mock and escapes HTML", async () => {
    const response = await post(JSON.stringify(form));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ message: "Your message has been sent successfully." });
    expect(provider).toHaveBeenCalled();
    expect(delivered).toMatchObject({
      reply_to: "student@example.test",
      html: expect.stringContaining("&lt;b&gt;this chapter&lt;/b&gt;"),
    });
  });

  it("keeps a provider failure private", async () => {
    const response = await post(JSON.stringify({ ...form, subject: "Delivery refused" }));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Failed to send message. Please try again later." });
  });
});
