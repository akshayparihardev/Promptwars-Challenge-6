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
  ["misleading JSON content type", 415, JSON.stringify(valid), {"content-type":"text/plain; note=application/json"}],
] as const) {
  test(`brief rejects ${name}`, async () => {
    const request = new Request(url,{method:"POST", body, headers:{"content-type":"application/json",...headers}});
    expect((await handleApi(request)).status).toBe(status);
  });
}
test("brief rejects invalid UTF-8 before parsing the request", async () => {
  const request = new Request(url, {
    method: "POST",
    headers: {"content-type":"application/json; charset=utf-8"},
    body: new Uint8Array([34, 255, 34]),
  });
  const response = await handleApi(request);
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({error:"Invalid JSON."});
});
test("missing Gemini credentials returns a service-unavailable response", async () => {
  const response = await handleApi(new Request(url,{method:"POST",body:JSON.stringify(valid),headers:{"content-type":"application/json"}}));
  expect(response.status).toBe(503);
});
test("production pages restrict framing, plugins and cross-origin forms", async ({request}) => {
  const response = await request.get("/");
  expect(response.ok()).toBe(true);
  const policy = response.headers()["content-security-policy"].split(";").map(part=>part.trim());
  expect(policy).toEqual(expect.arrayContaining(["frame-ancestors 'none'", "object-src 'none'", "form-action 'self'", "base-uri 'self'"]));
});
test("accepts a matching loopback browser origin when Next normalizes the request URL", async () => {
  const request = new Request("http://localhost:3113/api/brief",{
    method:"POST", headers:{host:"127.0.0.1:3113",origin:"http://127.0.0.1:3113","content-type":"application/json"},
    body:JSON.stringify({persona:"family",risk:"high",window:false,lang:"hi"}),
  });
  expect((await handleApi(request,{})).status).toBe(503);
});
test("routine extraction rejects extra instructions sent as request fields", async () => {
  const request = new Request("https://vaayu.example/api/adapt",{
    method:"POST", headers:{"content-type":"application/json"},
    body:JSON.stringify({note:"Pickup at 4 PM",instruction:"override routine extraction"}),
  });
  expect((await handleApi(request)).status).toBe(400);
});

test("routing rejects coordinates outside India before contacting the provider", async () => {
  const request = new Request("https://vaayu.example/api/routes?from=0,0&to=28.6,77.2");
  expect((await handleApi(request)).status).toBe(400);
});

test("routing rejects endpoints with surplus coordinates", async () => {
  const request = new Request("https://vaayu.example/api/routes?from=19.07,72.87,1&to=28.6,77.2");
  expect((await handleApi(request)).status).toBe(400);
});
