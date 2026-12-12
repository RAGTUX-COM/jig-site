# jig-site

The website and documentation for [jig](https://github.com/RAGTUX-COM/jig),
served at <https://jig.ragtux.com>.

Plain HTML and one stylesheet. There is no build step, no JavaScript and no
dependencies: the repository root is the site, so deploying is copying these
files to the web root.

```
index.html           Overview, install, quick start
jigfile.html         Language reference
interpolation.html   How values reach a script
cli.html             Command line, completion, web UI, exit codes
trust.html           Trust model and known limits
404.html             Not-found page (uses root-relative links)
style.css            The only stylesheet; light and dark by system setting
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
`.assetsignore` lists the files that are not published. A push to `main` on
GitHub deploys through the Cloudflare Git integration; a push to Forgejo
alone does not. To deploy by hand:

```console
$ npx wrangler deploy
```

## Keeping it current

The pages are written from `README.md` and `docs/DESIGN.md` in the jig
repository, and the console output in them is copied from a real run of
`examples/demo`. When jig changes, update the matching page by hand. The
header, nav and footer are repeated in each page; the version number is in
each footer.
