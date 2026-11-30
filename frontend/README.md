# qbit Explorer Frontend

You can build and run the frontend and proxy to the public qbit explorer backend at https://mempool.qbit.org (for easier frontend development), or you can connect it to your own backend for a full development instance, custom deployment, etc.

Jump to a section in this doc:
- [Quick Setup for Frontend Development](#quick-setup-for-frontend-development)
- [Manual Frontend Setup](#manual-setup)
- [Translations](#translations)

## Quick Setup for Frontend Development

If you want to quickly improve the UI, fix typos, or make other updates that don't require any backend changes, you don't need to set up an entire backend. `npm run dev` runs the frontend locally against the public qbit explorers and reloads the page as you edit.

### 1. Install

_Use the Node.js version in the repository's `.nvmrc` and the npm that ships with it._

```
git clone https://github.com/Qbit-Org/qbit-explorer
cd qbit-explorer
nvm use
cd frontend
npm ci
```

### 2. Run the Dev Loop

```
npm run dev
```

Open http://127.0.0.1:4200/. Mainnet requests, including the WebSocket, go to https://mempool.qbit.org, and testnet4 requests (`/testnet4/...`) to https://mempool-testnet.qbit.org. `/qbit-design/` is proxied to the published design contract at https://qbit.org/design/, as nginx does in production. The network menu offers mainnet and testnet4, and both stay on your local server.

Edits reload the open page by themselves, usually within a few seconds:

- component templates, styles and code, and `src/styles.scss`, through the Angular dev server;
- the themes, `src/theme-*.scss`, through a theme watcher that runs alongside it. If an edit breaks a theme while the dev loop runs, the watcher prints the error and the page keeps the theme's last good CSS until a save compiles again. Creating a file that a theme already `@use`s is not seen as a save: save the theme once more. A theme that does not compile when `npm run dev` starts stops it with the error, as there is no CSS yet to fall back to.

Ctrl-C stops the dev server and the theme watcher together, and so does a plain `kill` (SIGTERM) of the `npm` process.

`HOST` and `PORT` set where the dev server listens; they default to `127.0.0.1` and `4200`. `HOST` takes an IP address or a hostname, and `PORT` a number from 1 to 65535:

```
PORT=4300 npm run dev
```

To open the page from another machine, set `HOST` to an address that machine can reach. `MEMPOOL_HOSTNAME` and `MEMPOOL_TESTNET4_HOSTNAME` point the proxy at another deployment, as for `npm run serve:parameterized` (see `proxy.conf.parameterized.js`).

`npm run dev` uses the checked-in dev profile, `mempool-frontend-config.dev.json`: the production settings with testnet4 enabled locally. It does not read or change your own `mempool-frontend-config.json`.

**The data is live.** The broadcast page (`/tx/push`) sends what you submit to the real qbit mainnet (`/testnet4/tx/push` to testnet4), so a signed transaction submitted there is broadcast for real.

### 3. Test

After making your changes, stop `npm run dev` (the build rewrites the theme and config files it serves) and run the frontend checks that CI runs:

```
npm run lint
npm run smoke:qbit-scripts
npm run smoke:qbit-weight
npm run smoke:qbit-block-target
npm run smoke:qbit-reorg
npm run build
```

If all checks pass, submit your PR (see [`CONTRIBUTING.md`](../CONTRIBUTING.md)).

## Manual Setup

Set up the [backend](../backend/) first, if you haven't already.

### 1. Build the Frontend

_Use the Node.js version in the repository's `.nvmrc` and the npm that ships with it._

Build the frontend:

```
cd frontend
npm ci
npm run build
```

### 2. Run the Frontend

#### Development

To run your local frontend with your local backend:

```
npm run serve
```

#### Production

The `npm run build` command from step 1 above should have generated the site in `dist/mempool/browser/`. Put the contents of that directory onto your web server.

You will probably want to set up a reverse proxy, TLS, etc. There are sample nginx configuration files in the top level of the repository for reference, but note that support for such tasks is outside the scope of this project.

#### Server-side rendering

Instead of serving the static build, you can run a Node.js server that renders each page before sending it, so crawlers and link previews see the page's content:

```
npm run build:ssr
npm run serve:ssr
```

`build:ssr` runs `npm run build`, then builds the server into `dist/mempool/server/`. `serve:ssr` listens on port 4000, or on `PORT`. Put it behind your reverse proxy, and keep sending `/api`, including the WebSocket, to the backend.

A page waits for the API calls it makes while it renders. If it takes longer than `SSR_RENDER_TIMEOUT_MS`, an environment variable read at startup (5000 by default), the server sends the page for the browser to render instead, with `Cache-Control: no-store`, and logs its path.

The server renders pages only for the hostnames in `NG_ALLOWED_HOSTS`, Angular's environment variable, which it reads when it starts. List them without ports, separated by commas, such as `NG_ALLOWED_HOSTS=explorer.example.com,*.example.org`; `*.example.org` covers that domain's subdomains. A request for any other `Host` gets `400 Bad Request`, because the page's relative URLs resolve against that header, and so does a `Host` that holds anything but a hostname or IP address and an optional port. Without `NG_ALLOWED_HOSTS`, the server renders for `localhost`, `127.0.0.1`, and the domains in `PROD_DOMAINS` with their subdomains. That covers requests to the server itself, and a proxy that passes the server's address as `Host`. If your proxy passes the visitor's `Host` (`proxy_set_header Host $host;` in nginx), set `NG_ALLOWED_HOSTS` or `PROD_DOMAINS` to your site's hostnames. The server logs the list when it starts.

The server also reads these settings from `mempool-frontend-config.json`. It keeps the values set when it was built, so run `build:ssr` again after you change them.

- `NGINX_PROTOCOL`, `NGINX_HOSTNAME` and `NGINX_PORT`: where the server requests the API while it renders a page.
- `PROD_DOMAINS`: your site's domains, separated by commas, such as `"explorer.example.com"`.

## Translations

The language menu offers English only. The other `src/locale/messages.<lang>.xlf` files are inherited from upstream mempool, whose volunteer translators are credited in the [upstream frontend README](https://github.com/mempool/mempool/blob/v3.3.1/frontend/README.md#translators), and have not been updated for qbit. This project does not pull translations from upstream's Transifex project. See [`CONTRIBUTING.md`](../CONTRIBUTING.md#translations) for the translation policy.
