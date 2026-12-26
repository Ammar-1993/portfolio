<div align="center">

# Portfolio — Eng. Ammar Al-Najjar

**Bilingual Full-Stack Software Engineering Portfolio · Static-First Architecture · Zero-Dependency Vercel Serverless APIs · Git-Backed Headless CMS**

[![Live Arabic](https://img.shields.io/badge/Live_Site-Arabic_RTL-00a78e?style=for-the-badge&logo=vercel&logoColor=white)](https://ammar1993.vercel.app/)
[![Live English](https://img.shields.io/badge/Live_Site-English_LTR-0ea5e9?style=for-the-badge&logo=vercel&logoColor=white)](https://ammar1993.vercel.app/index-en.html)
[![GitHub Pages Mirror](https://img.shields.io/badge/Mirror-GitHub_Pages-222222?style=for-the-badge&logo=githubpages&logoColor=white)](https://ammar-1993.github.io/portfolio/)
[![Verify Build Sync](https://github.com/Ammar-1993/portfolio/actions/workflows/verify-build.yml/badge.svg?branch=main)](https://github.com/Ammar-1993/portfolio/actions/workflows/verify-build.yml)
[![Lighthouse Desktop](https://img.shields.io/badge/Lighthouse_Desktop-100%2F100-16a34a?style=for-the-badge&logo=lighthouse&logoColor=white)](https://pagespeed.web.dev/)

<br>

<img src="docs/screenshots/portfolio_home_dark.webp" alt="Eng. Ammar Al-Najjar Portfolio Interface" width="100%" />

<br>

![HTML5](https://img.shields.io/badge/HTML5-Semantic-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-Fluid_Responsive-1572B6?style=flat-square&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6%2B_Vanilla-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-20%2B_LTS-339933?style=flat-square&logo=node.js&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-Edge_%2B_Serverless-000000?style=flat-square&logo=vercel&logoColor=white)
![Resend](https://img.shields.io/badge/Resend-Transactional_Email-18181b?style=flat-square)
![PWA](https://img.shields.io/badge/PWA-Offline_Ready-5A0FC8?style=flat-square&logo=pwa&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-0284c7?style=flat-square)

[Arabic Version (RTL)](https://ammar1993.vercel.app/) · [English Version (LTR)](https://ammar1993.vercel.app/index-en.html) · [GitHub Pages Mirror](https://ammar-1993.github.io/portfolio/) · [Download CV](docs/Ammar_Ali_Software_Engineer_CV.pdf)

</div>

---

## Overview

A modern, ultra-fast bilingual (**Arabic RTL** & **English LTR**) personal portfolio platform engineered for **Eng. Ammar Al-Najjar**. Built with **zero frontend runtime frameworks** and **zero npm backend dependencies**, the project combines instant pre-rendered static delivery with **Vercel Serverless Functions** on Node.js 20+ for two production capabilities:

1. **Transactional Contact Pipeline (`POST /api/contact`):** Real-time AJAX contact delivery via **Resend**, featuring localized per-field validation, multi-layer anti-spam protection, and dual-origin CORS support for both Vercel and GitHub Pages.
2. **Git-Backed Headless Portfolio CMS ([`admin.html`](admin.html)):** A private, password-protected RTL admin console (`noindex, nofollow`) that compresses uploaded screenshots client-side to WebP and commits project updates, HTML rebuilds, cache bumps, and orphan image cleanups to GitHub in a single atomic Git commit.

---

## Key Highlights

- **Bilingual Dual-Entry Architecture:** Native Arabic (`lang="ar" dir="rtl"`) on [`index.html`](index.html) and English (`lang="en" dir="ltr"`) on [`index-en.html`](index-en.html), paired with stateful `#lang-toggle` navigation that preserves query/hash state.
- **Fluid Responsive Design:** Built with `clamp()` typography/spacing scales, `aspect-ratio: var(--tile-ratio)` cards, a precision radial SDLC orbit diagram, a compact mobile navigation drawer, and **zero inline `style="..."` attributes** in public pages.
- **Adaptive Light & Dark Theme:** Instant theme switching with `prefers-color-scheme` fallback, `localStorage` persistence, and real-time cross-tab synchronization (`storage` event).
- **Filterable Portfolio & Unified Case Study Modal:** Category filtering (`All`, `Web Projects`, `Mobile Projects`) powered by [`data/portfolio.json`](data/portfolio.json), synced static/hydrated rendering, and a single keyboard-trapped modal (`#case-study-modal`) handling engineering case studies, certificate galleries, and inline fullscreen expand zoom.
- **Serverless Contact API + Resend:** [`api/contact.js`](api/contact.js) delivers formatted HTML/plain-text emails with `reply_to`, inline per-field validation below every input, silent honeypot & timing traps, HTML escaping, and per-IP `429` rate limiting.
- **Git-Backed Headless CMS:** Authenticated CRUD + project reordering + Dry Run preview + JSON backups via [`admin.html`](admin.html), [`api/auth.js`](api/auth.js), [`api/upload-image.js`](api/upload-image.js), and [`api/projects.js`](api/projects.js) with single-commit atomicity through GitHub Git Data API.
- **Shared Static Builder, Bilingual HTML Template Engine, Modular CSS/JS Bundlers & CI Test Gate:** [`lib/html-builder.js`](lib/html-builder.js), [`lib/portfolio-builder.js`](lib/portfolio-builder.js), [`lib/certificates-builder.js`](lib/certificates-builder.js), [`lib/css-minifier.js`](lib/css-minifier.js), and [`lib/js-bundler.js`](lib/js-bundler.js) power [`build.js`](build.js) to render [`templates/`](templates/) + [`data/i18n/`](data/i18n/) into [`index.html`](index.html) & [`index-en.html`](index-en.html), bundle [`css/src/`](css/src/) -> [`css/style.css`](css/style.css) -> [`css/style.min.css`](css/style.min.css) and [`js/src/`](js/src/) -> [`js/main.js`](js/main.js), and auto-bump [`sw.js`](sw.js) locally — backed by a zero-dependency `node:test` suite ([`tests/run-tests.js`](tests/run-tests.js)) enforced on every push/PR via [`.github/workflows/verify-build.yml`](.github/workflows/verify-build.yml).
- **PWA & Offline Resilience:** Versioned Service Worker ([`sw.js`](sw.js), `v1.6.x`) using Stale-While-Revalidate for public shell/assets, explicit bypass rules for `/api/*` and admin files, installable [`manifest.json`](manifest.json), and [`offline.html`](offline.html) fallback.
- **Cookie-Free Vercel Web Analytics:** Privacy-first, zero-render-blocking visitor telemetry in [`js/main.js`](js/main.js) (`requestIdleCallback` injection, `/index.html` -> `/` Arabic/English route normalization, `/admin` & non-Vercel host exclusion to prevent `404` errors on GitHub Pages/localhost, custom interaction event hooks, and `/_vercel/*` bypass in [`sw.js`](sw.js)).
- **Comprehensive SEO & Schema.org:** Canonical and `hreflang` alternates, Open Graph/Twitter cards, SVG icon sprite ([`images/icons.svg`](images/icons.svg)), and dual JSON-LD graphs (`Person` & `CreativeWork`).

---

## Tech Stack

| Layer                 | Technologies & Implementation                                                                                                                            |
| :-------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Frontend**          | Modular HTML5 Templates (`templates/` + `data/i18n/*.json` -> `index.html`, `index-en.html`), Modular CSS3 (`css/src/*.css` -> `css/style.min.css`), Modular Vanilla ES6+ (`js/src/*.js` -> `js/main.js`, `js/portfolio-render.js`), Inline SVG Sprites |
| **Admin Console**     | Standalone RTL UI (`admin.html`, `css/admin.css`, `js/admin.js`), Client-Side `<canvas>` WebP Compression, Drag & Drop Gallery, Live AR/EN Card Preview  |
| **Serverless APIs**   | Zero-Dependency Node.js 20+ Vercel Functions (`api/contact.js`, `api/auth.js`, `api/projects.js`, `api/certificates.js`, `api/cv.js`, `api/upload-image.js`) |
| **Build, Tests & CI** | CommonJS Builders & CSS Minifier (`lib/*.js`, `build.js`), Built-in `node:test` Suite (`tests/run-tests.js`), GitHub Actions CI (`.github/workflows/verify-build.yml`) |
| **Media & Assets**    | Self-hosted `Cairo` WOFF2 + Google `Poppins`, WebP imagery, Python `Pillow` batch scripts (`scripts/`)                                                   |
| **PWA, Analytics & Security** | Service Worker (`sw.js`), Web App Manifest (`manifest.json`), Cookie-Free Vercel Web Analytics, Security Headers (`vercel.json`), Vercel Edge Firewall |
| **Hosting**           | **Primary:** Vercel (Global Edge CDN + Serverless Functions) · **Static Mirror:** GitHub Pages                                                           |

---

## System Architecture

```mermaid
flowchart TD
    subgraph BuildLayer["1. Data, Shared Builder & CI"]
        PJ["data/portfolio.json - Single Source of Truth"]
        BUILDER["lib/portfolio-builder.js - Escaped Card Generator"]
        CLI["build.js - Local CLI Static Sync"]
        CI[".github/workflows/verify-build.yml - Build Sync CI"]
        SCRIPTS["scripts/ - Python Pillow WebP & Resize Tools"]
        PJ --> BUILDER
        BUILDER --> CLI
        CLI -.->|Asserts 0 diff| CI
        SCRIPTS -->|Optimizes media| ASSETS["WebP, WOFF2 & SVG Assets"]
    end

    subgraph FrontendLayer["2. Bilingual Static-First Frontend"]
        AR["index.html - Arabic RTL"]
        EN["index-en.html - English LTR"]
        CSS["css/style.min.css - Fluid Layout & Themes"]
        RENDER["js/portfolio-render.js - Safe DOM Hydration"]
        MAIN["js/main.js - Nav, Theme, Case Study Modal, Contact AJAX"]
        CLI -->|Pre-renders cards| AR
        CLI -->|Pre-renders cards| EN
        ASSETS --> AR
        ASSETS --> EN
        CSS --> AR
        CSS --> EN
        RENDER --> AR
        RENDER --> EN
        MAIN --> AR
        MAIN --> EN
    end

    subgraph ServerlessLayer["3. Zero-Dependency Vercel Serverless APIs"]
        CONTACT["api/contact.js - CORS, Honeypot, Rate Limit"]
        RESEND["Resend Email API - ammaralnggar@gmail.com"]
        ADMINUI["admin.html + js/admin.js - RTL CMS & WebP Compression"]
        AUTH["api/auth.js - Auth, HMAC Cookie, CSRF Check"]
        UPLOAD["api/upload-image.js - WebP Magic-Bytes Blob"]
        PROJECTS["api/projects.js - Atomic GitHub Commit + Build"]
        GITHUB["GitHub Git Data API - Single Atomic Commit"]

        MAIN -->|POST /api/contact| CONTACT
        CONTACT -->|Sends email| RESEND
        ADMINUI -->|Cookie Auth| AUTH
        ADMINUI -->|POST WebP blob| UPLOAD
        ADMINUI -->|CRUD / Reorder / Dry Run| PROJECTS
        BUILDER --> PROJECTS
        UPLOAD --> GITHUB
        PROJECTS -->|Updates JSON, HTML, sw.js, sitemap.xml| GITHUB
    end

    subgraph PWALayer["4. PWA & Caching Layer"]
        SW["sw.js - Stale-While-Revalidate + API/Admin Bypass"]
        CACHE["Cache Storage - Shell, Fonts, Assets"]
        OFFLINE["offline.html - Offline Fallback"]
        AR --> SW
        EN --> SW
        SW <--> CACHE
        SW -->|Offline navigation fallback| OFFLINE
    end

    subgraph EdgeLayer["5. Edge Hosting & Security"]
        VERCEL["Vercel Edge CDN - Security Headers & Firewall"]
        GHP["GitHub Pages - Static Mirror"]
        USERS["Browsers, Mobile PWA & Crawlers"]
        VERCEL --> USERS
        GHP --> USERS
        GITHUB -.->|Auto-deploys| VERCEL
        GITHUB -.->|Deploys static mirror| GHP
    end
```

---

## Project Structure

```text
portfolio/
├── api/                        # Vercel Serverless Functions (Node.js 20+, 0 npm deps)
│   ├── _lib/
│   │   ├── auth.js             # Password verification, HMAC-SHA256 cookies, CSRF & JSON reader
│   │   └── github.js           # GitHub REST & Git Data API client (atomic commits)
│   ├── auth.js                 # GET/POST/DELETE admin session endpoint
│   ├── certificates.js         # GET/POST/PUT/PATCH/DELETE certificates CMS + orphan cleanup
│   ├── contact.js              # POST/OPTIONS contact handler via Resend API
│   ├── cv.js                   # GET/POST atomic CV PDF updater with magic-bytes validation
│   ├── projects.js             # GET/POST/PUT/PATCH/DELETE portfolio CMS + orphan cleanup
│   └── upload-image.js         # POST WebP/PDF magic-bytes validator & Git Blob uploader
├── assets/
│   ├── fonts/cairo/            # Self-hosted Cairo WOFF2 font weights
│   └── icons/                  # Favicons & maskable PWA icons (32, 180, 192, 512)
├── css/
│   ├── src/                    # 14 cascade-ordered modular CSS source files (tokens, layout, sections, modal)
│   ├── style.css               # Auto-generated bundled stylesheet (do not edit directly)
│   ├── style.min.css           # Production minified stylesheet
│   └── admin.css               # Admin console styles (Light/Dark RTL)
├── data/
│   ├── i18n/                   # Parity-checked AR & EN static UI translation dictionaries (ar.json, en.json)
│   ├── certificates.json       # Canonical academic & course certificates catalog
│   └── portfolio.json          # Canonical portfolio project catalog
├── docs/                       # Downloadable PDF resume & README UI/Lighthouse screenshots
│   ├── screenshots/            # UI & Lighthouse audit screenshots
│   └── Ammar_Ali_Software_Engineer_CV.pdf
├── images/                     # WebP hero/about/portfolio/certificate visuals & SVG sprite
├── js/
│   ├── admin/                  # Modular Admin CMS subsystems (core, projects, certificates, cv)
│   ├── admin.js                # Thin Admin CMS entry orchestrator (auth, theme, tabs)
│   ├── src/                    # 8 modular frontend JS source files (utils, analytics, theme, nav, modal, form, PWA)
│   ├── main.js                 # Auto-generated bundled frontend script (do not edit directly)
│   ├── portfolio-render.js     # Client-side escaped portfolio hydration fallback
│   └── theme-init.js           # Synchronous zero-FOUC theme initializer for admin.html
├── lib/
│   ├── certificates-builder.js # Shared certificates HTML generator, validator & orphan finder
│   ├── css-minifier.js         # Zero-dependency deterministic CSS bundler, minifier & balance checker
│   ├── html-builder.js         # Zero-dependency HTML partial/template renderer & AR/EN i18n parity validator
│   ├── js-bundler.js           # Zero-dependency deterministic JS module bundler & syntax validator
│   └── portfolio-builder.js    # Shared portfolio HTML/JSON-LD generator, validator & SW bumper
├── scripts/                    # Python Pillow image optimization & asset helpers
├── templates/
│   ├── layout.html             # Master bilingual HTML5 document shell
│   └── partials/               # 10 modular section partials (head, navbar, hero, about, services, portfolio, technologies, certifications, contact, footer-modals)
├── tests/
│   ├── helpers.js              # Shared mock req/res, env, fetch & GitHub Git Data API fixtures
│   ├── build-and-syntax.test.js # Syntax checks, CSS/JS bundlers & HTML/JSON-LD builders
│   ├── api-auth-contact.test.js # Serverless /api/auth, /api/contact & /api/upload-image tests
│   ├── api-cms.test.js         # Serverless /api/projects, /api/certificates & /api/cv CRUD tests
│   ├── security-analytics.test.js # Hobby budget, CSP/HSTS/429 hardening & Vercel Analytics VM tests
│   ├── site-integrity.test.js  # DOM/CSP/JSON-LD integrity, assets, SEO, section order & UI CTAs
│   └── run-tests.js            # Lightweight runner loading all tests/*.test.js suites
├── .github/workflows/
│   └── verify-build.yml        # CI pipeline running tests + verifying HTML & style.min.css sync
├── admin.html                  # Headless Portfolio Admin Console (noindex, nofollow)
├── build.js                    # Unified CLI build (minifies CSS, syncs HTML/JSON-LD & bumps sw.js)
├── index.html                  # Arabic (RTL) entry point
├── index-en.html               # English (LTR) entry point
├── manifest.json               # PWA manifest
├── offline.html                # Offline fallback page
├── robots.txt                  # Crawler directives (disallows /admin.html, /api/, and /tests/)
├── sitemap.xml                 # XML sitemap
├── sw.js                       # Service Worker (Network-First HTML + SWR assets + /api & /admin bypass)
├── vercel.json                 # Serverless config, noindex/no-store rules & security headers
└── LICENSE                     # MIT License
```

---

## Quick Start (Local Development)

### Prerequisites

- **[Node.js](https://nodejs.org/) v20+ LTS** (used by `build.js`, `lib/portfolio-builder.js`, and Vercel Serverless Functions)
- Modern web browser (Chrome, Edge, Firefox, or Safari)
- _(Optional)_ **Python 3** with `Pillow` for running batch media scripts in `scripts/`

### Run Locally

```bash
git clone https://github.com/Ammar-1993/portfolio.git
cd portfolio

# Serve over HTTP (recommended for Service Worker & PWA features)
npx serve .
```

- **Arabic:** `http://localhost:3000/index.html`
- **English:** `http://localhost:3000/index-en.html`

> To test Vercel Serverless Functions (`/api/contact`, `/api/auth`, `/api/projects`) locally with `.env.local`, use [`vercel dev`](https://vercel.com/docs/cli/dev). Note that opening the site from static hosting (like GitHub Pages) serves the contact form via cross-origin calls to Vercel, while `/admin.html` is intended to run on Vercel only.

---

## Build, Automated Testing & CI

Whenever files under [`templates/`](templates/), [`data/i18n/`](data/i18n/), [`css/src/`](css/src/), [`js/src/`](js/src/), [`data/portfolio.json`](data/portfolio.json), or [`data/certificates.json`](data/certificates.json) are edited locally outside [`admin.html`](admin.html), run the unified build and test commands before committing:

```bash
# 1. Render templates/ + data/i18n/*.json -> index.html & index-en.html, bundle CSS/JS, and auto-bump sw.js
node build.js

# 2. Run the zero-dependency modular test suite (or run one file: node --test tests/<suite>.test.js)
node tests/run-tests.js
```

- [`build.js`](build.js) deterministically bundles [`css/src/`](css/src/) into [`css/style.css`](css/style.css) and minifies it into [`css/style.min.css`](css/style.min.css) via [`lib/css-minifier.js`](lib/css-minifier.js), bundles [`js/src/`](js/src/) into [`js/main.js`](js/main.js) via [`lib/js-bundler.js`](lib/js-bundler.js), renders [`templates/`](templates/) + [`data/i18n/`](data/i18n/) (with strict AR/EN key parity checks via [`lib/html-builder.js`](lib/html-builder.js)) alongside `#portfolio-grid`, `CreativeWork` JSON-LD, and `#certifications` into [`index.html`](index.html) and [`index-en.html`](index-en.html), and automatically increments `VERSION` in [`sw.js`](sw.js) during local builds whenever served public assets change.
- [`tests/run-tests.js`](tests/run-tests.js) loads all 5 focused `tests/*.test.js` suites (sharing fixtures from [`tests/helpers.js`](tests/helpers.js)) on Node.js 20's built-in `node:test` runner to verify JS syntax, CSS/JS bundling, HTML/JSON-LD builders, mocked Serverless endpoints (`/api/auth`, `/api/contact`, `/api/upload-image`, `/api/projects`, `/api/certificates`, `/api/cv`), strict zero-inline-style CSP compliance, asset existence, and Vercel Hobby's 12-function ceiling. Each suite can also be run standalone via `node --test tests/<suite>.test.js`.
- [`.github/workflows/verify-build.yml`](.github/workflows/verify-build.yml) runs `node tests/run-tests.js` and `CI=true node build.js` on every push and pull request targeting `main`, failing CI immediately if any test breaks or if `index.html`, `index-en.html`, `css/style.css`, `css/style.min.css`, or `js/main.js` are out of sync.

### Image Optimization Scripts (Optional)

```bash
# Bulk convert screenshots to WebP
python scripts/convert-to-webp.py [optional_directory_path]

# Downscale oversized captures
python scripts/downscale-portfolio.py
```

---

## Environment Variables (Vercel Deployment)

Static pages deploy out of the box on both Vercel and GitHub Pages. To enable the Serverless Contact API and Headless Admin Console on Vercel, configure the following environment variables in **Vercel Project Settings**:

| Variable              | Feature     | Required | Description                                                                      |
| :-------------------- | :---------- | :------: | :------------------------------------------------------------------------------- |
| `RESEND_API_KEY`      | Contact API |   Yes    | Resend API key with `Sending access` for [`api/contact.js`](api/contact.js)      |
| `CONTACT_TO_EMAIL`    | Contact API | Optional | Recipient inbox address (defaults to `ammaralnggar@gmail.com`)                   |
| `CONTACT_FROM_EMAIL`  | Contact API | Optional | Sender identity (defaults to `Portfolio Contact <onboarding@resend.dev>`)        |
| `ADMIN_PASSWORD_HASH` | Admin CMS   |   Yes    | Salted `scrypt` password hash verified by [`api/_lib/auth.js`](api/_lib/auth.js) |
| `SESSION_SECRET`      | Admin CMS   |   Yes    | Random hex secret used to sign `HMAC-SHA256` session cookies                     |
| `GITHUB_TOKEN`        | Admin CMS   |   Yes    | Fine-Grained GitHub PAT (`Contents: Read and write`) scoped to this repository   |
| `GITHUB_OWNER`        | Admin CMS   |   Yes    | Repository owner (`Ammar-1993`)                                                  |
| `GITHUB_REPO`         | Admin CMS   |   Yes    | Repository name (`portfolio`)                                                    |
| `GITHUB_BRANCH`       | Admin CMS   |   Yes    | Target branch for atomic admin commits (`main` in Production)                    |

---

## Security & Anti-Spam Design

- **HTTP & Privacy Headers ([`vercel.json`](vercel.json)):** Enforces `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: strict-origin-when-cross-origin` site-wide, plus `X-Robots-Tag: noindex, nofollow` and `Cache-Control: no-store` on `/admin.html` and `/api/(.*)`.
- **Contact Form Protection ([`api/contact.js`](api/contact.js)):** Strict origin allowlist (`ammar1993.vercel.app` & `ammar-1993.github.io`), hidden honeypot field (`company`), minimum human fill-time check (`1.2s`), strict field validation with CRLF header-injection blocking, `escapeHtml` sanitization, and per-IP rate limiting (`5` requests per `10` minutes returning `429` + `Retry-After`).
- **Admin Authentication & Uploads ([`api/_lib/auth.js`](api/_lib/auth.js), [`api/upload-image.js`](api/upload-image.js)):** Key-stretched `scrypt` verification with `crypto.timingSafeEqual` and `700ms` failure delay; `HttpOnly; Secure; SameSite=Strict; Path=/api` cookies (`7200s` TTL); strict `Origin`/`Host` CSRF verification; binary `RIFF....WEBP` magic-byte inspection (`<= 1.5 MB`); `baseSha` optimistic locking (`409`); and Vercel Edge Firewall rate limiting on `/api/auth`.

---

## Performance & Lighthouse Benchmarks

Verified on live production (**Nov 28, 2026**) via **Google PageSpeed Insights** after shipping the responsive overhaul and admin platform:

| URL                                          |   Device    | Performance | Accessibility | Best Practices |   SEO   | Agentic Browsing |
| :------------------------------------------- | :---------: | :---------: | :-----------: | :------------: | :-----: | :--------------: |
| `https://ammar1993.vercel.app/`              | **Desktop** |   **100**   |    **100**    |    **100**     | **100** |     **2/2**      |
| `https://ammar1993.vercel.app/`              | **Mobile**  |   **96**    |    **100**    |    **100**     | **100** |     **2/2**      |
| `https://ammar1993.vercel.app/index-en.html` | **Desktop** |   **100**   |    **100**    |    **100**     | **100** |     **2/2**      |
| `https://ammar1993.vercel.app/index-en.html` | **Mobile**  |   **97**    |    **100**    |    **100**     | **100** |     **2/2**      |

![Lighthouse Audit Report](docs/screenshots/lighthouse_test.webp)

---

## Customization

- **Brand Color & Ratios ([`css/src/00-tokens-themes.css`](css/src/00-tokens-themes.css)):** Adjust `--main-color` (`#00a78e`), `--tile-ratio` (`4/3`), and `--tile-min-h` (`220px`) inside `:root`, then run `node build.js` to automatically regenerate [`css/style.css`](css/style.css), [`css/style.min.css`](css/style.min.css), and bump [`sw.js`](sw.js).
- **Static UI Copy & Contact Channels ([`data/i18n/`](data/i18n/), [`templates/partials/contact.html`](templates/partials/contact.html)):** Edit localized labels in [`data/i18n/ar.json`](data/i18n/ar.json) & [`data/i18n/en.json`](data/i18n/en.json) or shared markup in [`templates/partials/`](templates/partials/), then run `node build.js` to regenerate [`index.html`](index.html) and [`index-en.html`](index-en.html) in one step.
- **PWA Cache ([`sw.js`](sw.js)):** Automatically incremented by `node build.js` (locally) and by Admin CMS commits whenever public site assets change.

---

## Screenshots

|                         Arabic Light Theme (Home)                         |                        Arabic Dark Theme (Home)                        |
| :-----------------------------------------------------------------------: | :--------------------------------------------------------------------: |
|       ![Home — Light Arabic](docs/screenshots/portfolio_home.webp)        |    ![Home — Dark Arabic](docs/screenshots/portfolio_home_dark.webp)    |
|                       **English Dark Theme (LTR)**                        |                        **About & SDLC Profile**                        |
| ![Home — Dark English](docs/screenshots/portfolio_home_dark_english.webp) |        ![About Section](docs/screenshots/portfolio_about.webp)         |
|                           **Services Overview**                           |                        **Technologies & Stack**                        |
|      ![Services Overview](docs/screenshots/portfolio_services.webp)       | ![Technologies & Skills](docs/screenshots/portfolio_technologies.webp) |
|                     **Portfolio Gallery & Case Study Modal**              |                    **Certificates & Achievements**                     |
|       ![Portfolio Gallery](docs/screenshots/portfolio_gallery.webp)       | ![Certificates Section](docs/screenshots/portfolio_certificates.webp)  |

### Contact Section & Direct Channels

![Contact Panel — Reach & Form](docs/screenshots/portfolio_contact.webp)

---

## License

This project is open source and licensed under the [**MIT License**](LICENSE) (`Copyright (c) 2025 Ammar Al-Najjar`).

---

<div align="center">

### 👤 Author

**Eng. Ammar Al-Najjar (م. عمار النجار)** — Full-Stack Software Engineer

[![Email](https://img.shields.io/badge/Email-ammaralnggar%40gmail.com-EA4335?style=for-the-badge&logo=gmail&logoColor=white)](mailto:ammaralnggar@gmail.com)
[![WhatsApp](https://img.shields.io/badge/WhatsApp-Chat_Now-25D366?style=for-the-badge&logo=whatsapp&logoColor=white)](https://wa.me/967714294340)
[![GitHub](https://img.shields.io/badge/GitHub-Ammar--1993-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Ammar-1993)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-Connect-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/ammar1993/)
[![Portfolio](https://img.shields.io/badge/Visit-Portfolio-00a78e?style=for-the-badge&logo=google-chrome&logoColor=white)](https://ammar1993.vercel.app/)

<br>

<sub>© 2020–2026 Eng. Ammar Al-Najjar. Built with Vanilla Web Standards & Vercel Serverless.</sub>

</div>
