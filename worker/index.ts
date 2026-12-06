type Service = { fetch(request: Request): Promise<Response> };

export interface ContactEnv {
  ASSETS?: Service;
  CONTACT_RATE_LIMITER?: { limit(input: { key: string }): Promise<{ success: boolean }> };
  CONTACT_MODE?: "disabled" | "live" | "test";
  CONTACT_FROM?: string;
  CONTACT_EMAIL?: string;
  RESEND_API_KEY?: string;
  // Injected only by the isolated HTTP test runtime.
  RESEND_TEST?: Service;
  PUC_PREVIEW?: string;
  PUC_TRACE_ROUTING?: string;
}

const categories = new Set([
  "General Enquiry", "Report Broken PDF", "Content Correction", "Suggest a Feature",
  "Collaboration", "Advertisement", "Copyright / DMCA", "Other",
]);
const fields = new Set(["name", "email", "category", "subject", "message", "pageUrl"]);
const maxBodyBytes = 24 * 1024;
const emailPattern = /^[a-z0-9.!#$%&'*+/=?^_{}|~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
const providerUrl = "https://api.resend.com/emails";
const unavailable = { error: "Contact delivery is temporarily unavailable." };

function json(value: object, status: number, headers?: Record<string, string>) {
  return Response.json(value, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

async function readJson(request: Request): Promise<unknown> {
  const length = Number(request.headers.get("content-length"));
  if (length > maxBodyBytes) throw new RangeError();
  if (!request.body) throw new SyntaxError();
  const reader = request.body.getReader();
  const bytes = new Uint8Array(maxBodyBytes);
  let offset = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (offset + value.length > maxBodyBytes) {
        void reader.cancel().catch(() => {});
        throw new RangeError();
      }
      bytes.set(value, offset);
      offset += value.length;
    }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, offset)));
  } finally {
    reader.releaseLock();
  }
}

function validEmail(value: unknown): value is string {
  return typeof value === "string" && value.length <= 254 && emailPattern.test(value);
}

function validPageUrl(value: unknown, origin: string) {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password &&
      (url.origin === origin || url.origin === "https://www.pucnotes-solutions.com");
  } catch {
    return false;
  }
}

function escapeHtml(value: string) {
  const escapes: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return value.replace(/[&<>"']/g, (character) => escapes[character]);
}

export async function handleContact(request: Request, env: ContactEnv): Promise<Response> {
  if (request.method !== "POST") {
    return new Response(null, { status: 405, headers: { Allow: "POST", "Cache-Control": "no-store" } });
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json" ||
      !["identity", null].includes(request.headers.get("content-encoding"))) {
    return json({ error: "Expected application/json." }, 415);
  }

  const origin = new URL(request.url).origin;
  const suppliedOrigin = request.headers.get("origin");
  if (suppliedOrigin && suppliedOrigin !== origin) return json({ error: "Request origin is not allowed." }, 403);

  const mock = env.CONTACT_MODE === "test" ? env.RESEND_TEST : undefined;
  const live = env.CONTACT_MODE === "live" && env.CONTACT_RATE_LIMITER && env.RESEND_API_KEY;
  if (env.PUC_PREVIEW === "1" || (!mock && !live) || !validEmail(env.CONTACT_FROM) || !validEmail(env.CONTACT_EMAIL)) {
    return json(unavailable, 503);
  }

  try {
    if (env.CONTACT_RATE_LIMITER) {
      const identity = request.headers.get("CF-Connecting-IP") ?? "unknown";
      if (!(await env.CONTACT_RATE_LIMITER.limit({ key: identity })).success) {
        return json({ error: "Too many requests. Please try again later." }, 429, { "Retry-After": "60" });
      }
    }
  } catch {
    return json({ error: "An unexpected error occurred. Please try again later." }, 500);
  }

  let body: unknown;
  try {
    body = await readJson(request);
  } catch (error) {
    return error instanceof RangeError
      ? json({ error: "Request is too large." }, 413)
      : json({ error: "Invalid JSON body." }, 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some((key) => !fields.has(key))) {
    return json({ error: "Invalid contact form." }, 400);
  }

  const { name, email, category, subject, message, pageUrl } = body as Record<string, unknown>;
  if (!validEmail(email)) return json({ error: "A valid email address is required." }, 400);
  if (typeof subject !== "string" || !subject.trim()) return json({ error: "Subject is required." }, 400);
  if (typeof message !== "string" || message.trim().length < 10) {
    return json({ error: "Message must be at least 10 characters." }, 400);
  }
  if (typeof category !== "string" || !categories.has(category)) {
    return json({ error: "Please select a valid category." }, 400);
  }
  if (subject.length > 120 || /[\x00-\x1f\x7f]/.test(subject) || message.length > 5000 ||
      (name !== undefined && (typeof name !== "string" || name.length > 100)) ||
      (pageUrl !== undefined && !validPageUrl(pageUrl, origin))) {
    return json({ error: "A form field is invalid or too long." }, 400);
  }

  try {
    const html = [
      "<h2>New Contact Form Submission</h2>",
      "<p>Name: " + escapeHtml(typeof name === "string" ? name.trim() || "Anonymous" : "Anonymous") + "</p>",
      "<p>Email: " + escapeHtml(email) + "</p>",
      "<p>Category: " + escapeHtml(category) + "</p>",
      "<p>Subject: " + escapeHtml(subject) + "</p>",
      ...(typeof pageUrl === "string" ? ["<p>Page URL: " + escapeHtml(pageUrl) + "</p>"] : []),
      "<pre>" + escapeHtml(message) + "</pre>",
    ].join("");
    const outgoing = new Request(providerUrl, {
      method: "POST",
      redirect: "manual",
      headers: { Authorization: "Bearer " + (env.RESEND_API_KEY ?? ""), "Content-Type": "application/json" },
      signal: AbortSignal.timeout(5_000),
      body: JSON.stringify({
        from: "PUC Notes <" + env.CONTACT_FROM + ">",
        to: [env.CONTACT_EMAIL],
        reply_to: email,
        subject: "[" + category + "] " + subject,
        html,
      }),
    });
    const response = await (mock ? mock.fetch(outgoing) : fetch(outgoing));
    if (!response.ok) return json({ error: "Failed to send message. Please try again later." }, 500);
    const result = await response.json() as { id?: string };
    if (!result?.id) return json({ error: "Failed to send message. Please try again later." }, 500);
    return json({ message: "Your message has been sent successfully." }, 200);
  } catch {
    return json({ error: "An unexpected error occurred. Please try again later." }, 500);
  }
}

const worker = {
  async fetch(request: Request, env: ContactEnv): Promise<Response> {
    const url = new URL(request.url);
    let response: Response;
    if (url.pathname === "/api/contact/") {
      url.pathname = "/api/contact";
      response = Response.redirect(url, 308);
    } else if (url.pathname === "/api/contact") {
      response = await handleContact(request, env);
    } else if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      response = json({ error: "Not found." }, 404);
    } else {
      response = env.ASSETS ? await env.ASSETS.fetch(request) : new Response(null, { status: 404 });
    }
    if (env.PUC_TRACE_ROUTING !== "1" && env.PUC_PREVIEW !== "1") return response;
    const result = new Response(response.body, response);
    if (env.PUC_TRACE_ROUTING === "1") result.headers.set("X-PUC-Worker", "executed");
    if (env.PUC_PREVIEW === "1") result.headers.set("X-Robots-Tag", "noindex, nofollow");
    return result;
  },
};

export default worker;
