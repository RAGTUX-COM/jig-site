# jig-site

The website and documentation for [jig](https://github.com/RAGTUX-COM/jig),
served at <https://jig.ragtux.com>.

Plain HTML, one stylesheet and one small script. There is no build step and
there are no dependencies: the repository root is the site, so deploying is
copying these files to the web root.

`highlight.js` colours code blocks in the browser. Write code in the HTML
as plain escaped text inside `<pre><code class="language-X">`, where X is
`jig`, `console`, `bash`, `nu` or `ebnf`; a block without a class stays
uncoloured, and so does every block when JavaScript is off.

```
index.html           Overview, install, quick start
jigfile.html         Language reference
interpolation.html   How values reach a script
cli.html             Command line, completion, web UI, exit codes
trust.html           Trust model and known limits
compare.html         How jig differs from other runners
404.html             Not-found page (uses root-relative links)
style.css            The only stylesheet; light and dark by system setting
highlight.js         Syntax highlighting for code blocks; no dependencies
fonts/               Bricolage Grotesque (headings), Instrument Sans (text) and
                     JetBrains Mono (code), self-hosted woff2 with OFL licenses
og.png               Link-preview image (1200x630) for Open Graph and Twitter
og-image.html        Source of og.png; not published (see .assetsignore)
apple-touch-icon.png Home-screen icon, rendered from favicon.svg
favicon.svg
llms.txt             Index of the pages for AI agents
sitemap.xml          Page list for crawlers; update when adding a page
robots.txt           Allows all crawlers, points at the sitemap
wrangler.jsonc       Cloudflare configuration
.assetsignore        Files Cloudflare does not publish
```

Preview locally:

```console
$ python3 -m http.server 4321
```

## Deploying

Hosted on Cloudflare as a Worker with static assets. `wrangler.jsonc` makes
the repository root the site and serves `404.html` for unknown paths;
`.assetsignore` lists the files that are not published.

A push to `main` on GitHub (`RAGTUX-COM/jig-site`) deploys through Workers
Builds: the Worker `jig-site` is connected to that repository under
Settings → Builds, with no build command and `npx wrangler deploy` as the
deploy command. The build shows as a check on the GitHub commit. A push to
Forgejo alone does not deploy.

A push to any other branch runs `npx wrangler preview` instead, which
builds a preview of the branch without touching the live site. It needs
the `previews` block in `wrangler.jsonc`, empty as it is; without it the
branch's check fails.

If the repository moves to another GitHub account or is renamed, the
connection breaks silently: pushes stop deploying and the Builds page says
the project is disconnected. Install the "Cloudflare Workers and Pages"
GitHub app on the new owner with access to this repository, then disconnect
and reconnect the repository under Settings → Builds.

To deploy by hand (after `npx wrangler login`):

```console
$ npx wrangler deploy
```

## Keeping it current

The pages are written from `README.md` and `docs/DESIGN.md` in the jig
repository, and the console output in them is copied from a real run of
`examples/demo`. When jig changes, update the matching page by hand. The
header, nav and footer are repeated in each page; the version number is in
each footer.

Each page's `<head>` also repeats a canonical URL and Open Graph tags; a new
page needs its own. The front page carries a JSON-LD `SoftwareApplication`
block whose `softwareVersion` must match the footer. To regenerate `og.png`
after changing `og-image.html`:

```console
$ google-chrome --headless --hide-scrollbars --window-size=1200,630 \
    --screenshot="$PWD/og.png" "file://$PWD/og-image.html"
```
