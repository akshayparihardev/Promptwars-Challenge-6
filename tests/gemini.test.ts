import { expect, test as it } from "@playwright/test";
import { explain } from "../server/api";

it("uses the key's ranked text models, moves past quota errors and skips exhausted models on subsequent calls", async () => {
  const attempts: string[] = [];
  const loader = async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith("/models")) {
      return Response.json({ models: ["gemini-3.5-flash-lite","gemini-4-hydrogen","gemini-4-carbon","gemini-3.8-flash"].map(model => ({
        name: "models/" + model, supportedGenerationMethods: ["generateContent"]
      })) });
    }
    const model = url.pathname.split("/").at(-1)!.split(":")[0];
    attempts.push(model);
    if (model === "gemini-4-hydrogen") return Response.json({}, { status:429, headers:{"Retry-After":"120"} });
    if (model === "gemini-3.8-flash") return Response.json({}, { status:503 });
    return Response.json({candidates:[{content:{parts:[
      {text:"discard this reasoning",thought:true},
      {text:JSON.stringify({explanation:"Keep school pickup at its usual time and move play indoors while outdoor pollution is elevated."})}
    ]}}]});
  };
  const context = {persona:"family",risk:"high",window:false,lang:"en"} as const;
  const env = {GEMINI_API_KEY:"test-key"};
  expect(await explain(context,env,loader)).toMatchObject({engine:"Gemini",model:"gemini-3.5-flash-lite"});
  expect(attempts).toEqual(["gemini-4-hydrogen","gemini-3.8-flash","gemini-3.5-flash-lite"]);
  expect(await explain(context,env,loader)).toMatchObject({engine:"Gemini"});
  expect(attempts.slice(3)).toEqual(["gemini-3.5-flash-lite"]);
});

it("uses the rule-based brief if no eligible model is available", async () => {
  let calls = 0; const loader = async () => { calls++; return Response.json({models:[]}); };
  expect(await explain({persona:"family",risk:"unknown",window:false,lang:"en"},{GEMINI_API_KEY:"test-key"},loader)).toMatchObject({engine:"Planner"});
  expect(calls).toBe(1);
});

