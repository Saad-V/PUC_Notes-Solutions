import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { send } = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock("resend", () => ({
  Resend: class {
    emails = { send };
  },
}));

const form = {
  name: "Test Student",
  email: "student@example.test",
  category: "Report Broken PDF",
  subject: "Missing notes",
  message: "The classroom PDF could not be opened.",
  pageUrl: "https://www.pucnotes-solutions.com/2nd-puc-physics",
};

async function submit(body: unknown) {
  const { POST } = await import("@/app/api/contact/route");
  return POST(new NextRequest("http://localhost/api/contact", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }));
}

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("CONTACT_EMAIL", "inbox@example.test");
  vi.stubEnv("RESEND_API_KEY", "re_baseline_fixture_only");
  send.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/contact", () => {
  it.each([
    ["email", "", "A valid email address is required."],
    ["subject", "  ", "Subject is required."],
    ["message", "Too short", "Message must be at least 10 characters."],
    ["category", "Unrecognized", "Please select a valid category."],
  ])("returns 400 for invalid %s without calling Resend", async (key, value, error) => {
    const response = await submit({ ...form, [key]: value });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error });
    expect(send).not.toHaveBeenCalled();
  });

  it("passes the contact message to the configured inbox and returns 200", async () => {
    send.mockResolvedValue({ data: { id: "mock-id" }, error: null });
    const response = await submit(form);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ message: "Your message has been sent successfully." });
    expect(send).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      to: ["inbox@example.test"],
      from: "PUC Notes <onboarding@resend.dev>",
      replyTo: form.email,
      subject: "[Report Broken PDF] Missing notes",
      html: expect.stringContaining(form.message),
    }));
    expect(send.mock.calls[0][0].html).toContain(form.pageUrl);
  });

  it("returns a generic 500 when the provider reports an error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    send.mockResolvedValue({ data: null, error: { message: "Mock provider refusal" } });
    const response = await submit(form);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Failed to send message. Please try again later." });
    expect(send).toHaveBeenCalledOnce();
  });

  it("returns a generic 500 when the provider request rejects", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    send.mockRejectedValue(new Error("Mock network error"));
    const response = await submit(form);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "An unexpected error occurred. Please try again later." });
    expect(send).toHaveBeenCalledOnce();
  });
});
