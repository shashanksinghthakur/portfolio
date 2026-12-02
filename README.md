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


## Profile mark and intro

The nav logo is the profile picture (`icons/pfp-256.jpg`) inside a slowly turning palette ring, with a soft light passing across the sunglasses lenses now and then. The first full page load in a 30-minute window plays a short intro (about 1.5s): the ring draws around the picture, a soft light crosses the lenses once, and the picture flies into the nav. It's CSS only, doesn't block clicks, and is skipped for reduced-motion users and repeat loads.

Standalone copies for Gmail, signatures and socials are in `brand/avatar/`:
- `avatar-still-512.png`, `avatar-still-512.jpg`, `avatar-still-256.png` and `avatar-still-1024.png` are stills. Use one as the Gmail profile photo, because Gmail profile photos don't animate.
- `avatar-loop-256.gif` and `avatar-loop-512.gif` are 6s seamless loops (ring turn plus one lens glint; `-v2` copies are identical). The 256 GIF suits an email signature.
- `avatar-loop-512.mp4` and `avatar-loop-512.webm` are the same loop as video.

To re-render them, see `src/avatar/` (`loop.html` and `render.py`; needs Playwright, Chrome and ffmpeg).


## Contact me

Every page has a Contact me button at the right of the nav. It opens a slide-over (full-width on small screens) rather than a new page.

The form asks for a name, designation, project and link, 30–90 day targets, an optional one-liner, email (required), and optional X and Telegram handles. Continue opens an inline Calendly embed for https://calendly.com/shashank22sst/30min, with name, email, and a short summary of the answers pre-filled into the "Please share anything that will help prepare for our meeting" question. Answers stay in sessionStorage so the panel can be reopened and edited.

If the newsletter box is left ticked (it is on by default), the browser submits the email to Value Exchange (https://thevalueexchange.substack.com) the same way Substack's public embed does. Substack sends its own confirmation email.
