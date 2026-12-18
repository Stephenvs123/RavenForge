# RavenForge Technologies website

Static one-page site on Cloudflare Workers (static assets), with a contact form handled by the Worker that emails enquiries through Resend.

```
public/                 Everything served as the website
  index.html            The page
  styles.css            Styles (dark slate, steel-blue accent)
  script.js             Mobile menu, scroll effects, contact form
  _headers              Security headers and caching
  404.html              Not-found page
  assets/               Logo variants, favicons, social share image
src/index.js            Worker entry: routes /api/* to the handlers below
src/contact.js          POST /api/contact: validates the form, sends the email
wrangler.toml           Worker config (assets folder, non-secret variables)
brand/logo-original.png The original logo (not deployed)
```

No build step and no dependencies.

## 1. Replace the placeholders

Search the project for `TODO` and `example.com`:

| Where | What |
| --- | --- |
| `public/index.html`, contact section | Phone, email, area, hours |
| `public/index.html`, `<head>` | `https://www.example.com` (canonical, social image, JSON-LD) |
| `public/index.html`, About section | Your own company story |
| `wrangler.toml` | `CONTACT_TO` and `CONTACT_FROM` |

## 2. Set up Resend

1. Create a free account at https://resend.com.
2. Add and verify your domain (Resend gives you DNS records; if the domain is on Cloudflare this takes a minute).
3. Create an API key with "Sending access".
4. `CONTACT_FROM` must use the verified domain, for example `RavenForge Website <website@yourdomain.co.za>`.

## 3. Deploy to Cloudflare Workers

**Option A: Git (recommended).** Push this folder to a GitHub or GitLab repo, then in the Cloudflare dashboard go to
Workers & Pages > Create > Workers > Import a repository. Settings:

- Build command: (leave empty)
- Deploy command: `npx wrangler deploy`
- The Worker's name must match `name` in `wrangler.toml` (`ravenforge`).

Every push to the production branch deploys automatically.

**Option B: Deploy from your machine.**

```
npx wrangler login
npx wrangler deploy
```

Then add the secret (dashboard: your Worker > Settings > Variables and Secrets, type "Secret"; or run):

```
npx wrangler secret put RESEND_API_KEY
```

Secrets set this way take effect immediately and are kept across deploys.

Note: because `wrangler.toml` defines `CONTACT_TO` and `CONTACT_FROM`, change those in the file rather than in the dashboard.

## 4. Optional: Cloudflare Turnstile (spam protection)

The form already has a honeypot field and a minimum-time check. For stronger protection:

1. Cloudflare dashboard > Turnstile > Add widget, with your domain.
2. Put the **site key** in `public/index.html`: `<div class="cf-turnstile" data-sitekey="YOUR_SITE_KEY" ...>`.
3. Add the **secret key** as a secret named `TURNSTILE_SECRET_KEY`.

With no site key the widget is removed automatically, and with no secret the function skips the check.

## Test locally

```
copy .dev.vars.example .dev.vars    (then put your Resend key in it)
npx wrangler dev
```

Open http://localhost:8787.

For a quick look without the form, serve the `public` folder with any static server, for example
`python -m http.server 8000 --directory public`, then open http://localhost:8000.
Double-clicking `public/index.html` will not work: the page uses root paths like `/styles.css`, which only resolve through a server.

## How the form behaves

- With JavaScript: posts in the background, shows inline validation and a success or error message.
- Without JavaScript: posts normally and redirects back to `/?sent=1#contact` or `/?error=1#contact`.
- Replies: the email's Reply-To is the visitor's address, so you can just hit Reply.
