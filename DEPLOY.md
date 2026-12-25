# Deploy — schanensebastien.com (frontend)

The main static website for **[schanensebastien.com](https://schanensebastien.com)**,
hosted on **GitHub Pages**.

- Repository: `github.com/schanensebastien/schanensebastien.github.io`
- Custom domain: `schanensebastien.com` (set via the `CNAME` file)

## Preview locally

```bash
cd schanensebastien.github.io
python3 -m http.server 8080
# open http://localhost:8080
```

## Publish (upload)

GitHub Pages deploys automatically on every push to the default branch:

```bash
cd schanensebastien.github.io
git add -A
git commit -m "Update website"
git push
```

## IndexNow

Search engines that support IndexNow (Bing, Yandex and others) are notified after
public pages change. The verification key is the public file
`3fd1942cbe37480cb97ea59c0257bbe8.txt`
at the site root (the key issued in Bing / IndexNow). GitHub Actions (`.github/workflows/indexnow.yml`) submits
added, updated or deleted **indexable** HTML URLs after a push to `main`.
Impressum, Datenschutz and the 404 page are never submitted.

Manual commands, from this folder:

```bash
# one or more URLs
npm run indexnow -- https://schanensebastien.com/kostenschaetzer.html

# every URL in sitemap.xml (first-time / full recrawl hint)
npm run indexnow:sitemap

# print the payload without sending
npm run indexnow:dry
```

A failed IndexNow ping does not affect the live website.

## Rebuild the bundled assets

Pages load `js/site.min.js`, not the individual scripts. After editing any of
`js/firebase-config.js`, `js/tracking-config.js`, `js/consent.js`,
`js/analytics.js`, `js/notify.js` or `js/main.js`, rebuild it in that order:

```bash
cd schanensebastien.github.io
printf 'import "./firebase-config.js";\nimport "./tracking-config.js";\nimport "./consent.js";\nimport "./analytics.js";\nimport "./notify.js";\nimport "./main.js";\n' > js/_site-entry.js
npx esbuild js/_site-entry.js --bundle --minify --charset=utf8 --target=es2015 '--banner:js="use strict";' --outfile=js/site.min.js
rm js/_site-entry.js
```

`js/contact.js` → `js/contact.min.js` and `css/docscan.css` → `css/docscan.min.css`
are built the same way. `js/estimator.js` and `css/estimator.css` are served
unminified and only on `kostenschaetzer.html`; `js/roi.js` likewise, only on
`dokumente-archiv-wuerzburg.html`.

Pages reference the shared files with a version suffix such as
`css/docscan.min.css?v=20261225b`. After a rebuild, raise that date in every
HTML file so returning visitors do not keep a cached copy:

```bash
sed -i 's/?v=20261225/?v=YYYYMMDD/g' *.html */index.html
```

Pages in a subfolder (for example `externe-verwaltung-wuerzburg/index.html`)
use root-relative links (`/css/...`, `/js/...`) so they work at any depth.

## Connect the contact form to the backend

The email backend lives in the separate `../backend/` folder (Firebase). After
you deploy it (see [`../backend/README.md`](../backend/README.md)), paste each
function URL into [`js/firebase-config.js`](js/firebase-config.js) (Firebase v2
gives separate `*.run.app` URLs per function):

```js
window.DOCSCAN_CONTACT_URL = "https://contact-xxxxx-ey.a.run.app";
window.DOCSCAN_NOTIFY_VISIT_URL = "https://notifyvisit-xxxxx-ey.a.run.app";
```

The backend allows the `schanensebastien.com` origin via CORS.

> The previous in-repo Gmail-OAuth2 backend (`functions/`, `firebase.json`) has
> been removed. The active backend is now the separate `../backend/` project.
> Frontend/Firebase config for this site is documented in `SETUP.md`.

## First-time setup / DNS

See the master guide [`../DEPLOYMENT.md`](../DEPLOYMENT.md) → *Project 1:
schanensebastien.com* for repo creation, enabling Pages, and DNS records.

## Before going live — checklist

- [ ] Fill in the postal address in `impressum.html` **and** `datenschutz.html`.
- [ ] Add USt-IdNr. / Kleinunternehmer note in `impressum.html` as applicable.
- [ ] Have the privacy policy reviewed (template, not legal advice).
- [ ] Deploy `../backend/` and wire the contact form to its endpoint.
- [ ] Test the contact form end to end.
