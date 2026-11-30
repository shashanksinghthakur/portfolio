# Growth Portfolio

Public growth portfolio of X work for Covalent, GPUNET, and Avitus: rebrand films, launch stories, revenue and fundraising, product numbers, and UGC campaigns.

- Live site (after DNS): https://portfolio.wolfitis.xyz
- GitHub Pages URL: https://shashanksinghthakur.github.io/portfolio/

Open `index.html` for the cross-brand highlights and the brand list; each brand has its own page. The site is static HTML, CSS, and JS and works offline once cloned.

## Updating the site

Edits are made in the build source (`src/` in this repo, or `/workspace/portfolio-src` on the build machine), then regenerated and copied into the repo root:

1. Edit templates, CSS, or JS in `src/`. Cross-brand landing highlights and X Community counts live in `HIGHLIGHTS` and `COMPANIES` in `src/build.py`.
2. Run `src/build.py` (it reads company data from `/workspace/<company>/` and writes a full site to `/workspace/portfolio-site/`).
3. Run `src/make_lite.py` to produce the deployable lite copy in `/workspace/portfolio-site-lite/`, then copy the generated pages, `favicon.ico`, `icons/`, `css/`, `js/`, `data/`, `fonts/`, and `media/` into this repo root. Leave `CNAME`, `.nojekyll`, `README.md`, and `src/` in place.
4. Commit and push to `main`:

```bash
cd /workspace/portfolio-repo
git add -A
git status
git commit -m "Update portfolio site"
git push origin main
```

GitHub Pages publishes from the `main` branch root. The site usually updates within a minute or two.

## Custom domain

Point a CNAME record for host `portfolio` on `wolfitis.xyz` at `shashanksinghthakur.github.io`. HTTPS can be enforced in the repo's Pages settings after the DNS record has propagated.

## Analytics

PostHog (US cloud) is loaded on every page by `src/build.py` (`POSTHOG_SNIPPET`): pageviews, page leave (time on page and scroll depth), autocapture clicks, heatmaps and session replay with inputs masked. `src/analytics.js` adds a few named events: `brand_card_clicked`, `highlight_section_viewed`, `carousel_slide_viewed`, `video_played`, `outbound_x_click` and `filter_used`. The key is PostHog's public client-side project key. Analytics only loads over http(s), so a local `file://` copy makes no network calls.

