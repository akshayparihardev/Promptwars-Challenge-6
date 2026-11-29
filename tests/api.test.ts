import { expect, test } from "@playwright/test";
import { handleApi } from "../server/api";

const url = "https://vaayu.example/api/brief";
const valid = {persona:"family", risk:"high", window:false, lang:"en"};
for (const [name, status, body, headers] of [
  ["cross-origin request", 403, JSON.stringify(valid), {origin:"https://other.example"}],
  ["oversized request without declared length", 413, " ".repeat(1025), {}],
  ["malformed JSON", 400, "{", {}],
  ["unexpected context field", 400, JSON.stringify({...valid, prompt:"custom"}), {}],
  ["unsupported content type", 415, JSON.stringify(valid), {"content-type":"text/plain"}],
] as const) {
  test(`brief rejects ${name}`, async () => {
    const request = new Request(url,{method:"POST", body, headers:{"content-type":"application/json",...headers}});
    expect((await handleApi(request)).status).toBe(status);
  });
}
test("missing Gemini credentials returns a labelled local explanation", async () => {
  const response = await handleApi(new Request(url,{method:"POST",body:JSON.stringify(valid),headers:{"content-type":"application/json"}}));
  expect(await response.json()).toMatchObject({engine:"Planner", language:"en"});
});
test("production pages restrict framing, plugins and cross-origin forms", async ({request}) => {
  const response = await request.get("/");
  expect(response.ok()).toBe(true);
  const policy = response.headers()["content-security-policy"].split(";").map(part=>part.trim());
  expect(policy).toEqual(expect.arrayContaining(["frame-ancestors 'none'", "object-src 'none'", "form-action 'self'", "base-uri 'self'"]));
});
