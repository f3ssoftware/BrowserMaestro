# API Browser Maestro

A **NestJS** HTTP service that **starts Google Chrome** with isolated **user profiles**, optional **upstream proxies** (HTTP / SOCKS5), and a **Chrome DevTools Protocol (CDP)** endpoint. Other tools—such as **Puppeteer**, Playwright, or custom clients—can connect to that endpoint and drive the browser over the network.

The codebase follows **hexagonal (ports & adapters) architecture** so domain logic stays independent from Chrome, the file system, and the web framework.

---

## Table of contents

- [Who is this for?](#who-is-this-for)
- [What it does (in plain language)](#what-it-does-in-plain-language)
- [Features](#features)
- [Documentation in this repo](#documentation-in-this-repo)
- [Requirements](#requirements)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [HTTP API (overview)](#http-api-overview)
- [Repository layout](#repository-layout)
- [Scripts](#scripts)
- [How to contribute (everyone)](#how-to-contribute-everyone)
- [How to contribute (developers)](#how-to-contribute-developers)
- [Topics to study (curated)](#topics-to-study-curated)
- [Security](#security)
- [License](#license)

---

## Who is this for?

- **Automation engineers** who want a small API that hands out a **debug URL** for an already-running Chrome.
- **Researchers and students** learning how **browser automation**, **proxies**, and **CDP** fit together.
- **Contributors** who want to improve docs, tests, accessibility of explanations, or code—**including people who do not write code** (see [How to contribute (everyone)](#how-to-contribute-everyone)).

---

## What it does (in plain language)

1. You send a JSON request with a **profile id** (like a label for a Chrome data folder) and, if you want, a **proxy** address.
2. The server makes sure Chrome is running for that profile (or starts it), optionally using that proxy.
3. The server answers with a **`debugUrl`**: a web address Chrome exposes for **remote control** (the DevTools protocol).
4. A separate program—often **Puppeteer** running on the same machine or connected through a secure tunnel—opens that address and controls tabs, clicks, and navigation.

This project **does not** embed Puppeteer inside the server as the primary driver; it **orchestrates Chrome** and lets **clients** attach via CDP. See [docs/puppeteer-integration.md](docs/puppeteer-integration.md) for a full client-side walkthrough.

---

## Features

- **Profile-based Chrome** — Each `profileId` maps to a directory under the configured profiles root (default `./data/profiles`).
- **Optional proxies** — Datacenter, residential, mobile, SOCKS5, etc., passed as Chrome’s `--proxy-server`; URLs are normalized (bare `host:port`, vendor `HOST:PORT:USER:PASS`, minor typos).
- **Authenticated HTTP proxies** — Uses a local **proxy-chain** bridge so Chrome does not mishandle `user:pass@` in `--proxy-server`.
- **Reuse and refresh** — Same profile + same proxy returns the existing instance; changing the proxy for a profile restarts Chrome for that profile.
- **Proxy diagnostics** — `POST /sun-browser/proxy/test` runs **curl** on the server through your proxy to allowlisted URLs (helps separate proxy issues from Chrome issues).
- **OpenAPI** — Interactive docs at `/api`, machine-readable spec at `/api-json` and `/api-yaml`.

---

## Documentation in this repo

| Document | Purpose |
|----------|---------|
| [docs/puppeteer-integration.md](docs/puppeteer-integration.md) | Connect an external app with **Puppeteer**; networking caveats (`debugUrl` / `localhost`). |
| [docs/architecture.md](docs/architecture.md) | High-level **hexagonal** view and scaling ideas. |
| [docs/sunbrowser-module.md](docs/sunbrowser-module.md) | **Sun Browser** module layout, ports, and use case flow. |
| [docs/tasks-contract.md](docs/tasks-contract.md) | Short note on tasks and adapters (integration contract). |
| [docker-compose.prod.yml](docker-compose.prod.yml) | Production-oriented **MongoDB** example (optional; not required to run the Nest app itself). |
| [docker-compose.yml](docker-compose.yml) | Local **MongoDB** for development (optional). |

The **authoritative API contract** for request/response shapes is **OpenAPI** (`/api-json`), generated from NestJS code and decorators.

---

## Requirements

- **Node.js** (see `package.json` engines if present; otherwise use a current LTS version).
- **npm** (or compatible client) for installs and scripts.
- **Google Chrome or Chromium** installed on the machine that runs the API, unless you point `CHROME_PATH` to a binary.

Optional:

- **Docker** — only if you use the provided Compose files for MongoDB or other services.
- **curl** — on the server, for `POST /sun-browser/proxy/test`.

---

## Quick start

```bash
git clone <your-fork-or-repo-url>
cd api-browser-maestro
npm install
```

Ensure Chrome/Chromium is discoverable (or set `CHROME_PATH`).

```bash
npm run start:dev
```

- **HTTP API** — default `http://localhost:3000`
- **Swagger UI** — `http://localhost:3000/api`
- **Health check** — `GET http://localhost:3000/` returns a short text response

Optional local MongoDB (not required for the Sun Browser HTTP flows described above):

```bash
cp .env.example .env   # adjust if needed
docker compose up -d
```

---

## Configuration

Environment variables are described in [src/openapi.ts](src/openapi.ts) (API description block) and in [docs/puppeteer-integration.md](docs/puppeteer-integration.md). Common ones:

| Variable | Role |
|----------|------|
| `CHROME_PATH` | Full path to Chrome/Chromium if not on `PATH`. |
| `SUN_BROWSER_PROFILES_DIR` | Root folder for profile directories (default `./data/profiles`). |
| `SUN_BROWSER_FIRST_PORT` | First **remote debugging** port to allocate (default `9222`). |
| `SUN_BROWSER_CHROME_EXTRA_ARGS` | Extra Chrome flags when a proxy is set. |
| `SUN_BROWSER_SKIP_LOCAL_PROXY_BRIDGE` | Set to `1` or `true` to skip the local proxy bridge (only if you understand the trade-offs). |
| `LOG_LEVEL` | `debug` / `verbose` for more Nest logs. |

Never commit real secrets. Use `.env` locally (ignored by git) and copy from `.env.example` where provided.

---

## HTTP API (overview)

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/` | Simple liveness / greeting. |
| `POST` | `/sun-browser/browsers` | Open or reuse Chrome for a `profileId`; optional `proxy`; returns `debugUrl` for CDP. |
| `POST` | `/sun-browser/proxy/test` | Test a proxy from the server with curl (allowlisted targets). |

There is **no built-in authentication** on these routes. For any deployment reachable beyond your laptop, put the service behind **TLS**, **authentication**, and **network controls**.

---

## Repository layout

```text
src/
  app.module.ts          # Root Nest module
  main.ts                # Bootstrap, validation pipe, OpenAPI
  openapi.ts             # Swagger / OpenAPI setup
  sun-browser/           # Sun Browser bounded context (hexagonal)
    application/         # Use cases
    domain/              # Entities and ports
    infrastructure/      # Adapters (Chrome, FS, curl, …)
    presentation/        # HTTP controllers and DTOs
docs/                    # Architecture and integration guides
test/                    # e2e tests (Jest)
```

---

## Scripts

| Command | Meaning |
|---------|---------|
| `npm run start` | Start once. |
| `npm run start:dev` | Dev mode with reload. |
| `npm run start:prod` | Run compiled output (`npm run build` first). |
| `npm run build` | Compile TypeScript to `dist/`. |
| `npm run test` | Unit tests (`*.spec.ts` under `src/`). |
| `npm run test:e2e` | End-to-end tests. |
| `npm run test:cov` | Unit tests with coverage. |
| `npm run lint` | ESLint (with `--fix`). |
| `npm run format` | Prettier on `src` and `test`. |

---

## How to contribute (everyone)

You can help **without writing code**. Open source projects rely on many kinds of contribution.

**Documentation and learning**

- Fix typos, unclear sentences, or broken links in **README** and **`docs/`**.
- Suggest **examples** (carefully—no real passwords, IPs, or vendor secrets).
- Translate or summarize docs for your community (blog posts, videos—link back to this repo if you publish).

**Quality and feedback**

- **Try the quick start** and report what confused you (issue or discussion, depending on what the project uses).
- **Report bugs** with steps to reproduce, OS, Node version, and Chrome version.
- **Suggest features** with the problem you are solving, not only a solution.

**Design and accessibility**

- Improve **Swagger** descriptions indirectly by proposing clearer text for endpoints (maintainers can map them into code).
- Call out **inaccessible** or confusing UI in `/api` if something is hard to use.

**Community**

- Answer questions in issues if you already figured something out.
- Share the project responsibly (respect security: do not expose open CDP ports on the public internet).

**Security**

- Report security issues through a **private** channel if the maintainer provides one; otherwise follow [Security](#security).

---

## How to contribute (developers)

1. **Fork** and create a **branch** for your change (`fix/…`, `feat/…`, `docs/…`).
2. Keep changes **focused**—one logical change per pull request when possible.
3. Run **`npm run lint`** and **`npm run test`** before submitting.
4. Add or update **tests** when behavior changes.
5. Match existing **style** (Prettier, ESLint, Nest patterns).
6. For API changes, update **OpenAPI**-relevant decorators so `/api-json` stays accurate.

If you are new to **NestJS** or **hexagonal architecture**, read [docs/sunbrowser-module.md](docs/sunbrowser-module.md) and skim `src/sun-browser/` from `presentation/` inward.

---

## Topics to study (curated)

These topics help you **understand** and **extend** this project. You do not need to master all of them to make a first contribution.

**Browsers and automation**

- [Chrome DevTools Protocol (CDP)](https://chromedevtools.github.io/devtools-protocol/) — how remote debugging and automation attach to Chrome.
- [Puppeteer](https://pptr.dev/) — a common client library that connects via `browserURL` (see our [puppeteer-integration.md](docs/puppeteer-integration.md)).

**Networking**

- HTTP and SOCKS **proxies**, `user:pass` in URLs, and why browsers sometimes need a **local bridge** for authenticated proxies.

**Backend (this stack)**

- [NestJS](https://docs.nestjs.com/) — modules, controllers, dependency injection, validation pipes.
- [class-validator](https://github.com/typestack/class-validator) / [class-transformer](https://github.com/typestack/class-transformer) — DTO validation used in HTTP bodies.

**Architecture**

- [Hexagonal architecture (ports and adapters)](https://alistair.cockburn.us/hexagonal-architecture/) — short articles and talks; see [docs/architecture.md](docs/architecture.md).

**OpenAPI**

- [OpenAPI 3](https://swagger.io/specification/) — what `/api-json` describes.

---

## Security

- **Do not** expose Chrome’s **debug port** or this API **to the open internet** without **TLS**, **authentication**, and tight **firewall** rules.
- **Never commit** `.env`, real proxy credentials, or Chrome profile data under `data/profiles/` (see `.gitignore`).
- **Responsible disclosure:** if you find a vulnerability, contact maintainers privately if a security policy is published; avoid public issues for exploit details until fixed.

---

## License

The package metadata may still list `UNLICENSED`. For a **public open source** project, maintainers should add an explicit **`LICENSE`** file (for example MIT, Apache-2.0, or another OSI-approved license) and align `package.json` **license** with that choice. Contributors: do not assume you may reuse the code until a clear license is published—ask the maintainers if unsure.

