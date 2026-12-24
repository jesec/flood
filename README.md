# Flood

[![Flood logo](https://github.com/jesec/flood/raw/master/flood.svg)](https://flood.js.org)

[![Build](https://github.com/jesec/flood/actions/workflows/build.yml/badge.svg)](https://github.com/jesec/flood/actions/workflows/build.yml)
[![Crowdin](https://badges.crowdin.net/flood/localized.svg)](https://crowdin.com/project/flood)
[![Discord server badge](https://img.shields.io/discord/418267176873623553.svg?style=flat-square)](https://discord.gg/Z7yR5Uf)

Flood is a monitoring service for various torrent clients. It's a Node.js service that communicates with your favorite torrent client and serves a decent web UI for administration. [Flood-UI](https://github.com/Flood-UI) organization hosts related projects.

#### Supported Clients

| Client                                                          | Support                                                                                                        |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| [rTorrent](https://github.com/rakshasa/rtorrent)                | :white_check_mark: ([tested](https://github.com/jesec/flood/blob/master/server/.vitest/rtorrent.setup.ts))     |
| [qBittorrent](https://github.com/qbittorrent/qBittorrent) v4.1+ | :white_check_mark: ([tested](https://github.com/jesec/flood/blob/master/server/.vitest/qbittorrent.setup.ts))  |
| [Transmission](https://github.com/transmission/transmission)    | :white_check_mark: ([tested](https://github.com/jesec/flood/blob/master/server/.vitest/transmission.setup.ts)) |
| [Deluge](https://github.com/deluge-torrent/deluge) v2+          | :alembic: Experimental                                                                                         |

##### RTorrent Notes

For now, rakshasa/rtorrent and jesec/rtorrent are both supported.

##### Deluge Notes

Enable Deluge's bundled **Label** plugin to use native labels as Flood tags. Each torrent can have one label. To assign a
label from an RSS rule, create it in Deluge or Flood first. Rules continue downloading if their saved label is unavailable.

After toggling the plugin in Deluge, return focus to the Flood window to refresh the available controls. If the window
already has focus, reload the page. Open the tag selector again to refresh the list of native labels. The sidebar reserves
the name `untagged` for its untagged filter, so use a different label name if you want to filter by it.

#### Integrating with Flood

Flood provides an OpenAPI specification and interactive Swagger UI for API documentation:

- **OpenAPI spec**: Available at `/api/openapi.json`
- **Swagger UI**: Interactive API documentation at `/api/docs/`

You can also check out:

- [list of unofficial client API libraries](https://github.com/jesec/flood/wiki/List-of-unofficial-client-API-libraries)
- [list of unofficial API integrations](https://github.com/jesec/flood/wiki/List-of-unofficial-API-integrations)

Flood conforms to [Semantic Versioning](https://semver.org) conventions.

#### Feedback

If you have a specific issue or bug, please file a [GitHub issue](https://github.com/jesec/flood/issues). Please join the [Flood Discord server](https://discord.gg/Z7yR5Uf) to discuss feature requests and implementation details.

#### More Information

Check out the [Wiki](https://github.com/jesec/flood/wiki) for more information.

# Getting started

### Pre-Requisites

Install [Node.js runtime](https://nodejs.org/). Flood tracks `Current` and provides support to `Active LTS` as well.

- Debian, Ubuntu (`apt`/`.deb`) and Enterprise Linux (`yum`/`dnf`/`.rpm`) -based distributions users can install `nodejs` from [NodeSource](https://github.com/nodesource/distributions) software repository.
- Windows users can use [winget](https://docs.microsoft.com/en-us/windows/package-manager/winget), [Chocolatey](https://chocolatey.org/packages/nodejs) or installer.
- macOS users can use [brew](https://brew.sh/) or installer.
- Check [Node.js website](https://nodejs.org/en/download/package-manager) for more.

### Installation

- (sudo) `npm install --global flood` or `npx flood`. Use `@jesec/flood` for cutting-edge builds.
- Download a single-executable build from [Releases](https://github.com/jesec/flood/releases) (or rolling build from [Actions](https://nightly.link/jesec/flood/workflows/publish-rolling/master)). It bundles `Node.js`, so [Pre-Requisites](#pre-requisites) do not apply, and supports `Linux`, `macOS` and `Windows`.
  - These builds bundle a `small-icu` Node.js without break-iterator data, so `flood --help` aborts in `Intl.Segmenter#segment()` (reached via `yargs` → `cliui` → `string-width`) with a `RangeError`, or a plain crash such as `SIGSEGV` on older builds ([nodejs/node#51752](https://github.com/nodejs/node/issues/51752), [yao-pkg/pkg#289](https://github.com/yao-pkg/pkg/issues/289)). Normal startup is unaffected. The matching ICU data (`icudt78l.dat`) ships next to them, so point `NODE_ICU_DATA` at the directory holding it: `NODE_ICU_DATA=/opt/flood ./flood --help`. It must match `process.versions.icu` of the bundled Node.js. `npm` installs, the standard Docker image, and the distroless image run on a stock `full-icu` Node.js and are unaffected; the `.deb` package installs the data and sets `NODE_ICU_DATA` itself.
- [Build from source](https://github.com/jesec/flood#Building-Flood).

### Run

`flood` or `npx flood` if you installed Flood via `npm`.

`npm run start` if you compiled Flood from source.

Check [Wiki](https://github.com/jesec/flood/wiki) for how to install Flood as a service.

### Configuration

Flood uses a command line configuration interface.

Run `flood --help`, `npx flood --help` or `npm run start -- --help` to get help about command line arguments.

If you want to know more about configurations, check [shared/schema/Config.ts](https://github.com/jesec/flood/blob/master/shared/schema/Config.ts).

When Flood's builtin user management is enabled (default), you will be prompted to configure the connection to torrent client when loading the web interface.

**What to configure**

1. If you are proxying requests to Flood from your own web server, configure Flood's path from the host at the `--baseuri` (or `baseURI`) property. All requests will be prefixed with this value.
   - For example, if serving Flood from `https://foo.bar/apps/flood`, you would set `baseURI` to `/apps/flood`. If serving flood from `https://foo.bar`, you do not need to configure `baseURI`.
   - Read more about proxying requests to Flood in the [Wiki](https://github.com/jesec/flood/wiki).
1. Check [Wiki](https://github.com/jesec/flood/wiki), especially `Security` sections.

### Upgrade

Run the installation command again.

### Troubleshooting

- Flood and filesystem:
  - Flood server performs file operations itself. As such, Flood needs to have permissions/access to the files.
  - Flood only uses the path provided by the torrent client so it needs to have the same filesystem context as the torrent client. If a file is "/path/to/a/file" to the torrent client, it has to be "/path/to/a/file" to Flood in order to get file operations working. It can't be "/mnt/some/different/path/file".
- rTorrent:
  - Linux users can download the latest static executable (available for `amd64` and `arm64`) from [jesec/rtorrent](https://github.com/jesec/rtorrent). Alternatively, use package managers such as `apt`, `yum`, `pacman` of the platform to install rTorrent.
  - macOS users can use `brew` to install rTorrent.
  - [Compile](https://github.com/rakshasa/rtorrent/wiki/Installing): XMLRPC support flag (`--with-xmlrpc-c`) is required during compilation.
  - Certain features (sequential download, initial seeding, etc.) are not available in vanilla rTorrent.
- Ask for help in the [Flood Discord server](https://discord.gg/Z7yR5Uf).

### Docker

`docker run -it jesec/flood --help`

Images are published to `jesec/flood` on Docker Hub and `ghcr.io/jesec/flood` on GHCR for `linux/amd64` and `linux/arm64`.

| Tag                                   | Source                                                  |
| ------------------------------------- | ------------------------------------------------------- |
| `latest`, `<version>` (e.g. `4.17.0`) | GitHub releases. `latest` points to the newest release. |
| `master`                              | Rolling build of the `master` branch.                   |
| `master-distroless`                   | Rolling distroless build of the `master` branch.        |

Use `latest` for stable releases (there is no separate `stable` tag) and `master` for cutting-edge builds. The distroless variant is only published for `master`.

The regular image (`latest`, `<version>`, `master`) is based on Alpine. It contains Node.js, npm, a shell, `mediainfo`, `tini` and coreutils, and runs as the non-root `download` user.

The distroless image (`master-distroless`) is based on Debian via `gcr.io/distroless/nodejs24-debian13`. It contains Flood, Node.js, `tini` and the `df` command; there is no shell, no package manager and no `mediainfo`, so the media info API is unavailable. It is smaller and exposes less surface, but you cannot exec into it for debugging. It runs as UID/GID `1001`.

To upgrade, `docker pull jesec/flood` (or the tag you use).

Note that you have to let Docker know which port should be exposed (e.g. `-p 3000:3000`) and folder mapping (e.g. `-v /data:/data`).

Don't forget to pay attention to `flood`'s arguments like `--port` and `--allowedpath`.

Alternatively, you can pass in environment variables instead (e.g. `-e FLOOD_OPTION_port=3000`).

Checkout [Run Flood (and torrent clients) in containers](https://github.com/jesec/flood/discussions/120) discussion.

Filesystem parts in [Troubleshooting](https://github.com/jesec/flood#troubleshooting) are especially important for containers.

## Building Flood

### Clone from repository

`git clone https://github.com/jesec/flood.git`

### Compiling assets and starting the server

From the root of the Flood directory...

1. Run `pnpm install`.
1. Run `pnpm run build`.
1. Run `pnpm start`.

Access the UI in your browser. With default settings, go to `http://localhost:3000`. You can configure the port via `--port` argument.

**Notes**

- When you use `pnpm run start` to execute Flood, you have to pass command line arguments after `--`. For example, `pnpm run start -- --host 0.0.0.0 --port 8080`. This applies to any `pnpm run` (e.g. `start:development:client`).

### Updating

1. To update, run `git pull` in this repository's directory.
1. Kill the currently running Flood server.
1. Run `pnpm install` to update dependencies.
1. Run `pnpm run build` to transpile and bundle static assets.
1. Start the Flood server with `pnpm start`.

### Local Development

1. Run `pnpm install`.
1. Run `pnpm run start:development:server` and `pnpm run start:development:client` in separate terminal instances.
   - `pnpm run start:development:server` uses [tsx](https://www.npmjs.com/package/tsx) to watch for changes to the server-side source. Or open the folder with VS code and then `Run -> Start Debugging`. You may use a [Javascript IDE](https://code.visualstudio.com/) to debug server codes.
   - `pnpm run start:development:client` watches for changes in the client-side source. Access the UI in your browser. Defaults to `localhost:4200`. You may use browser's [DevTools](https://developers.google.com/web/tools/chrome-devtools) to debug client codes.

`--help --show-hidden` shows advanced arguments.

`--proxy` proxies requests from a development client to a URL of your choice (usually URL to a Flood server). It is useful when you wish to do development on the frontend but not the backend. Or when the frontend and backend are being developed on different hosts.

### Building Docker

1. `docker build --pull --rm -f Dockerfile -t flood:latest .`
1. `docker run -it flood --help`
