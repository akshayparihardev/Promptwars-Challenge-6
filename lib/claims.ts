/** Reject unsupported claims before a generated household explanation reaches the UI. */
export function acceptsExplanation(text: string, language: "en" | "hi") {
  const normalized = text.normalize("NFKC").replace(/\p{Cf}/gu, "").toLowerCase();
  if (language === "hi" && !/\p{Script=Devanagari}/u.test(normalized)) return false;
  const withoutPollutantNames = normalized.replace(/(?<![\p{L}\p{N}])pm\s*(?:2\.5|10)(?![\p{L}\p{N}])/gu, "particulates");
  if (/[\p{N}<>]|https?:/u.test(withoutPollutantNames)) return false;
  const english = /\b(?:saf(?:e|er|est|ely|ety)|guarantee\w*|risk[ -]?free|harmless|cure\w*|diagnos\w*|no (?:risk|danger)|perfectly clean)\b/u;
  const hindi = /सुरक्षित|सुरक्षा की गारंटी|गारंटी|हानिरहित|खतरामुक्त|जोखिम[ -]?मुक्त|कोई (?:भी )?(?:खतरा|ख़तरा|जोखिम|नुकसान) नहीं|बिलकुल साफ|बिल्कुल साफ|बेफिक्र|बेफ़िक्र|निश्चिंत/u;
  return !english.test(normalized) && !hindi.test(normalized);
}
