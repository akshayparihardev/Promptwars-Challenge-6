import { handleApi } from "../../../server/api";
export const dynamic = "force-dynamic";
function handle(request: Request) {
  return handleApi(request, {
    OPENAQ_API_KEY: process.env.OPENAQ_API_KEY,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY
  });
}
export const GET = handle;
export const POST = handle;
