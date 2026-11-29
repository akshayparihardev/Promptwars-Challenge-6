import { expect, test } from "@playwright/test";
import { acceptsExplanation } from "../lib/claims";
import { explain } from "../server/api";

test("rejects numeric claims, Hindi assurances and disguised safety words", () => {
  for (const text of ["यह समय पूरी तरह सुरक्षित है।", "कोई भी जोखिम नहीं है।", "यह जोखिम-मुक्त है।", "यह समय २० मिनट का है।", "This is sa\u200bfe.", "There is no danger."]) {
    expect(acceptsExplanation(text, text.startsWith("T") ? "en" : "hi")).toBe(false);
  }
  expect(acceptsExplanation("बाहर जाने का समय बदलने से पहले स्थानीय पूर्वानुमान देखें।", "hi")).toBe(true);
});

test("unsupported Hindi output falls back to a labelled Hindi planner brief", async () => {
  const loader = async (input: RequestInfo | URL) => new URL(String(input)).pathname.endsWith("/models")
    ? Response.json({models:[{name:"models/gemini-3.8-flash", supportedGenerationMethods:["generateContent"]}]})
    : Response.json({candidates:[{content:{parts:[{text:JSON.stringify({explanation:"आपके परिवार के लिए यह समय पूरी तरह सुरक्षित है।"})}]}}]});
  const result = await explain({persona:"family",risk:"high",window:false,lang:"hi"},{GEMINI_API_KEY:"fixture"},loader);
  expect(result).toMatchObject({engine:"Planner",language:"hi"});
  expect(result.text).not.toContain("सुरक्षित");
});
