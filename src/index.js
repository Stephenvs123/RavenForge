// Cloudflare Worker entry point.
// Static files in public/ are served by Workers Static Assets (see [assets] in wrangler.toml).
// Only /api/* requests reach this code (run_worker_first), so the contact form is handled here.

import { onRequestPost, onRequest as methodNotAllowed } from "./contact.js";

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (pathname === "/api/contact") {
      return request.method === "POST" ? onRequestPost({ request, env }) : methodNotAllowed();
    }

    // Any other path: hand back to the static assets (which serve 404.html when nothing matches).
    return env.ASSETS.fetch(request);
  },
};
