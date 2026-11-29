import { handleApi, type Secrets } from "./api";
type WorkerEnv = Secrets & { ASSETS: { fetch(request: Request): Promise<Response> } };
const worker = {
  fetch(request: Request, env: WorkerEnv): Promise<Response> {
    if (new URL(request.url).pathname.startsWith("/api/")) return handleApi(request,env);
    return env.ASSETS.fetch(request);
  }
};
export default worker;
