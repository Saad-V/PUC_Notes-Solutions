import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleContact, type ContactEnv } from "../../worker";

const send = vi.fn<(request: Request) => Promise<Response>>();
const env: ContactEnv = {
  CONTACT_MODE: "test",
  CONTACT_FROM: "onboarding@resend.dev",
  CONTACT_EMAIL: "inbox@example.test",
  RESEND_TEST: { fetch: send },
};

const form = {
  name: "Test Student",
  email: "student@example.test",
  category: "Report Broken PDF",
  subject: "Missing notes",
  message: "The classroom PDF could not be opened.",
  pageUrl: "https://www.pucnotes-solutions.com/2nd-puc-physics",
};

function submit(body: unknown, configuration = env) {
  return handleContact(new Request("http://localhost/api/contact", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }), configuration);
}

beforeEach(() => { send.mockReset(); });
afterEach(() => vi.restoreAllMocks());

describe("POST /api/contact", () => {
  it.each([
    ["email", "", "A valid email address is required."],
    ["subject", "  ", "Subject is required."],
    ["message", "Too short", "Message must be at least 10 characters."],
    ["category", "Unrecognized", "Please select a valid category."],
  ])("returns 400 for invalid %s without contacting the provider", async (key, value, error) => {
    const response = await submit({ ...form, [key]: value });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error });
    expect(send).not.toHaveBeenCalled();
  });

  it("passes the contact message to the configured inbox and returns 200", async () => {
    send.mockResolvedValue(Response.json({ id: "mock-id" }));
    const response = await submit(form);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ message: "Your message has been sent successfully." });
    expect(send).toHaveBeenCalledOnce();
    expect(await send.mock.calls[0][0].json()).toMatchObject({
      to: ["inbox@example.test"],
      from: "PUC Notes <onboarding@resend.dev>",
      reply_to: form.email,
      subject: "[Report Broken PDF] Missing notes",
      html: expect.stringContaining(form.message),
    });
  });

  it("returns a generic 500 when the provider reports an error", async () => {
    send.mockResolvedValue(new Response("Private provider detail", { status: 422 }));
    const response = await submit(form);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Failed to send message. Please try again later." });
    expect(send).toHaveBeenCalledOnce();
  });

  it("returns a generic 500 when the provider request rejects", async () => {
    send.mockRejectedValue(new Error("Mock network error"));
    const response = await submit(form);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "An unexpected error occurred. Please try again later." });
    expect(send).toHaveBeenCalledOnce();
  });

  it("refuses preview delivery even when a provider mock exists", async () => {
    expect((await submit(form, { ...env, PUC_PREVIEW: "1" })).status).toBe(503);
    expect(send).not.toHaveBeenCalled();
  });

  it("charges repeated invalid and oversized submissions before parsing", async () => {
    const limit = vi.fn()
      .mockResolvedValueOnce({ success: true })
      .mockResolvedValueOnce({ success: true })
      .mockResolvedValueOnce({ success: true })
      .mockResolvedValue({ success: false });
    const configuration = { ...env, CONTACT_RATE_LIMITER: { limit } };
    const submission = (body = "{") => new Request("http://localhost/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json", "CF-Connecting-IP": "192.0.2.1" },
      body,
    });
    expect((await handleContact(submission(), configuration)).status).toBe(400);
    expect((await handleContact(submission(), configuration)).status).toBe(400);
    expect((await handleContact(submission(JSON.stringify({ ...form, message: "x".repeat(25 * 1024) })), configuration)).status).toBe(413);
    const request = submission();
    const stream = vi.spyOn(request, "body", "get");
    const response = await handleContact(request, configuration);
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("60");
    expect(limit.mock.calls).toEqual(Array.from({ length: 4 }, () => [{ key: "192.0.2.1" }]));
    expect(stream).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("rejects method, media type and origin before charging the limiter", async () => {
    const limit = vi.fn(async () => ({ success: false }));
    const configuration = { ...env, CONTACT_RATE_LIMITER: { limit } };
    const url = "http://localhost/api/contact";
    expect((await handleContact(new Request(url), configuration)).status).toBe(405);
    expect((await handleContact(new Request(url, { method: "POST", body: "text" }), configuration)).status).toBe(415);
    const foreign = new Request(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://elsewhere.example.test" },
    });
    expect((await handleContact(foreign, configuration)).status).toBe(403);
    expect(limit).not.toHaveBeenCalled();
  });

  it("fails closed with missing live configuration and does not read the body", async () => {
    for (const configuration of [
      { ...env, CONTACT_MODE: "live" as const, RESEND_API_KEY: "synthetic-not-a-key" },
      { ...env, CONTACT_MODE: "live" as const, CONTACT_RATE_LIMITER: { limit: vi.fn() } },
      { ...env, CONTACT_FROM: undefined },
    ]) {
      const request = new Request("http://localhost/api/contact", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: "{",
      });
      const stream = vi.spyOn(request, "body", "get");
      expect((await handleContact(request, configuration)).status).toBe(503);
      expect(stream).not.toHaveBeenCalled();
    }
    expect(send).not.toHaveBeenCalled();
  });

  it("rejects rate-limited submissions before delivery", async () => {
    const limit = vi.fn(async () => ({ success: false }));
    const response = await submit(form, { ...env, CONTACT_RATE_LIMITER: { limit } });
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("60");
    expect(limit).toHaveBeenCalledOnce();
    expect(send).not.toHaveBeenCalled();
  });

});
