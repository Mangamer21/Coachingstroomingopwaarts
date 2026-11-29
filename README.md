# Astro Starter Kit: Blog

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/cloudflare/templates/tree/main/astro-blog-starter-template)

![Astro Template Preview](https://github.com/withastro/astro/assets/2244813/ff10799f-a816-4703-b967-c78997e8323d)

<!-- dash-content-start -->

Create a blog with Astro and deploy it on Cloudflare Workers as a [static website](https://developers.cloudflare.com/workers/static-assets/).

Features:

- ✅ Minimal styling (make it your own!)
- ✅ 100/100 Lighthouse performance
- ✅ SEO-friendly with canonical URLs and OpenGraph data
- ✅ Sitemap support
- ✅ RSS Feed support
- ✅ Markdown & MDX support
- ✅ Built-in Observability logging

<!-- dash-content-end -->

## Getting Started

Outside of this repo, you can start a new project with this template using [C3](https://developers.cloudflare.com/pages/get-started/c3/) (the `create-cloudflare` CLI):

```bash
npm create cloudflare@latest -- --template=cloudflare/templates/astro-blog-starter-template
```

A live public deployment of this template is available at [https://astro-blog-starter-template.templates.workers.dev](https://astro-blog-starter-template.templates.workers.dev)

## 🚀 Project Structure

Astro looks for `.astro` or `.md` files in the `src/pages/` directory. Each page is exposed as a route based on its file name.

There's nothing special about `src/components/`, but that's where we like to put any Astro/React/Vue/Svelte/Preact components.

The `src/content/` directory contains "collections" of related Markdown and MDX documents. Use `getCollection()` to retrieve posts from `src/content/blog/`, and type-check your frontmatter using an optional schema. See [Astro's Content Collections docs](https://docs.astro.build/en/guides/content-collections/) to learn more.

Any static assets, like images, can be placed in the `public/` directory.

## 🧞 Commands

All commands are run from the root of the project, from a terminal:

| Command                           | Action                                           |
| :-------------------------------- | :----------------------------------------------- |
| `npm install`                     | Installs dependencies                            |
| `npm run dev`                     | Starts local dev server at `localhost:4321`      |
| `npm run build`                   | Build your production site to `./dist/`          |
| `npm run preview`                 | Preview your build locally, before deploying     |
| `npm run astro ...`               | Run CLI commands like `astro add`, `astro check` |
| `npm run astro -- --help`         | Get help using the Astro CLI                     |
| `npm run build && npm run deploy` | Deploy your production site to Cloudflare        |
| `npm wrangler tail`               | View real-time logs for all Workers              |

## 👀 Want to learn more?

Check out [our documentation](https://docs.astro.build) or jump into our [Discord server](https://astro.build/chat).

## Credit

This theme is based off of the lovely [Bear Blog](https://github.com/HermanMartinus/bearblog/).

## Websitebeheer

De beheeromgeving staat op `/login` en `/admin`. Beheerders kunnen daar contactgegevens, diensten en tarieven, reviews en foto's aanpassen en elk onderdeel apart opslaan. Foto's kunnen verwijzen naar een bestaande afbeelding in `public/` (bijvoorbeeld `/mijn-foto.jpg`) of naar een HTTPS-afbeelding. JPG-, PNG- en WebP-bestanden tot 8 MB kunnen ook vanaf een telefoon of computer worden geüpload. Opgeslagen wijzigingen worden direct gepubliceerd; de beheeromgeving toont eerdere versies die je kunt terugzetten.

De inhoud wordt voor alle bezoekers opgeslagen in Cloudflare D1. Maak voor productie een database en vervang in `wrangler.json` de voorbeeldwaarde `database_id` door de ID die Wrangler teruggeeft:

```sh
npx wrangler d1 create coachingstroomopwaarts-content
```

Voer daarna de migratie uit en stel beheerdersgegevens in als Cloudflare Worker-secrets:

```sh
npx wrangler d1 migrations apply coachingstroomopwaarts-content --remote
npx wrangler secret put ADMIN_USERNAME
npx wrangler secret put ADMIN_PASSWORD
npx wrangler secret put ADMIN_SESSION_SECRET
npm run build && npm run deploy
```

Gebruik een uniek, sterk wachtwoord voor `ADMIN_PASSWORD` en een aparte lange, willekeurige waarde voor `ADMIN_SESSION_SECRET`. Voor lokale ontwikkeling maak je `.dev.vars` met deze drie variabelen, voer je `npx wrangler d1 migrations apply coachingstroomopwaarts-content --local` uit en start je `npm run dev`.

### Deployen zonder terminal

Na het samenvoegen van de workflow naar `main` kun je deployen vanaf de GitHub-website:

1. Maak in Cloudflare onder **Storage & databases → D1 SQL Database** een database met de naam `coachingstroomopwaarts-content`. Bewaar de database-ID en account-ID.
2. Open **Storage & databases → R2 object storage**. Als R2 nog niet is ingeschakeld, schakel het daar eerst in en voltooi de setup. Maak daarna een bucket met de naam `coachingstroomopwaarts-media`.
3. Maak in Cloudflare onder **My Profile → API Tokens** een token met **Account → Workers Scripts → Edit**, **Account → D1 → Edit**, **Account → Workers R2 Storage → Edit** en **Account → Account Settings → Read**.
4. Open in GitHub **Settings → Secrets and variables → Actions**. Voeg als repository variables `CLOUDFLARE_ACCOUNT_ID` en `CLOUDFLARE_D1_DATABASE_ID` toe. Voeg als repository secrets `CLOUDFLARE_API_TOKEN`, `ADMIN_USERNAME`, `ADMIN_PASSWORD` en `ADMIN_SESSION_SECRET` toe.
5. Open **Actions → Deploy to Cloudflare → Run workflow**.

De workflow controleert eerst of de R2-bucket bestaat, voert daarna de D1-migraties uit, bouwt en publiceert de website en stelt de admin-inloggegevens in. Deel API-tokens of wachtwoorden niet in issues, pull requests of chat.

Als `/login` de melding **"Beheerderslogin is nog niet ingesteld"** toont, ontbreken een of meer runtime secrets op de productie-Worker. Open in Cloudflare **Workers & Pages → coachingstroomopwaarts → Settings → Variables and Secrets** en stel `ADMIN_USERNAME`, `ADMIN_PASSWORD` en `ADMIN_SESSION_SECRET` opnieuw in als secrets voor **Production**. Sla de wijzigingen op en probeer daarna opnieuw in te loggen.
