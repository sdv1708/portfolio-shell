// Runs the Worker's /api routes on Cloudflare Pages.
import worker from "../../../worker/index.ts";

type Env = Parameters<typeof worker.fetch>[1];

export const onRequest = ({ request, env }: { request: Request; env: Env }) => worker.fetch(request, env);
