# Jovial website and playground

[Open the playground](https://jovial.zthxxx.me) to use Jovial in a real Zsh shell. The static site runs an Alpine Linux aarch64 guest through [unkernel](https://github.com/pithings/unkernel), entirely in the visitor's browser.

Tools, Zinit, plugins and sample projects are installed when the image is built. The guest starts without a network device. Each page load or restart creates a fresh environment in memory.

## Development

Use Node.js 24.20 or newer with WebAssembly JSPI, Bun 1.4.2 and pnpm 9.6.0. Package versions are maintained in the root `pnpm-workspace.yaml` catalog.

```sh
pnpm install --frozen-lockfile
pnpm build:image
pnpm dev
```

Open the local URL printed by Vite. `pnpm check` checks TypeScript; `pnpm verify:image` boots the generated image without networking and checks its installed environment. `pnpm build` builds a new image and the production site in `site/dist/`.

If the default `node` executable is older than 24.20, set `JOVIAL_NODE` to a compatible executable for image commands:

```sh
JOVIAL_NODE=/path/to/node pnpm build:image
```

Image builds probe the Alpine aarch64 package index across mirrors, then fall back to the official CDN if installation fails. Set `ALPINE_MIRROR` to a mirror origin to skip the probe. Installer output streams to `.cache/logs/image-build.log`.

The browser must support WebAssembly JSPI. The page checks support before downloading the environment and explains how to proceed when it is unavailable.

## Project structure

| Path | Responsibility |
| --- | --- |
| `src/main.ts` | Terminal tabs, active commands, appearance switching and environment lifecycle |
| `src/theme.ts` | Remembered appearance preference and the xterm palette |
| `src/page.css` | Homepage layout, light/dark page palettes and background decoration |
| `src/github.ts` | Public GitHub Star count |
| `src/terminal-tab.ts` | Per-tab Zsh, output, first-prompt readiness and disposal |
| `src/resize.ts` | Pointer, touch and keyboard terminal resizing |
| `src/runtime.ts` | Shared kernel lifecycle and independent guest PTYs |
| `src/runtime/` | Worker protocol, image manifest, disk reads and download cache |
| `src/showcase.ts` | On-demand examples and zoom controls |
| `src/guide.ts` | Installation snippets and customization tabs |
| `src/customization/options.ts` | Settings, validation and the assignments shared by the live preview and .zshrc |
| `src/customization/presets.ts` | Complete prompt styles with paired light and dark palettes |
| `src/customization/history.ts` | In-memory undo and redo, including grouped typing and color edits |
| `src/customization/share.ts` | Versioned, compressed URL fragments for validated prompt settings |
| `src/customization/import.ts` | Local parsing of supported literal assignments and skipped-line diagnostics |
| `src/customization/export.ts` | Marked .zshrc blocks, placement instructions and the Markdown request for an agent |
| `src/customization/preview.ts` | Isolated preview shells in the existing Linux guest |
| `scripts/pack.ts` | Content-addressed disk chunks and boot bundles |
| `src/shell-ready.ts` | First-prompt handshake with the guest shell |
| `src/terminal.ts` | Terminal font loading and character metrics |
| `src/demos.ts` | Initial directories and each tab's preset commands |
| `image/` | Guest configuration and sample projects |
| `image/sources.json` | Pinned kernel and plugin sources with SHA-256 checksums |
| `fonts/sources.json` | Pinned Hack Nerd Font Mono release and checksum |
| `scripts/prepare-fonts.ts` | Preparation of self-hosted font files in `public/fonts/` |
| `scripts/build-image.ts` | Source downloads and build orchestration in Bun |
| `scripts/image-worker.ts` | Provisioning, tracing boot reads and verification through Node's JSPI runtime |
| `scripts/verify-image.ts` | Offline guest verification entry point |
| `public/runtime/` | Generated Alpine and data disk chunks, boot bundles, manifest and notices |
| `.cache/` | Local source cache and complete build logs |

`public/runtime/`, `public/fonts/`, `.cache/` and `dist/` are ignored by Git. CI prepares a new image for each source build.

Run `bun test site/src` from the repository root with Zsh installed. When changing a configurable default in `jovial.zsh-theme`, update the matching field in `src/customization/options.ts`. The tests load the real theme, check defaults and evaluate the same exported block against both light and dark terminal backgrounds.

The customizer starts a separate interactive shell when the preview comes into view. Changing settings starts a fresh preview using a temporary `ZDOTDIR` and leaves the four project tabs alone. The previous prompt stays visible until the new one is painted. The preview loads the theme directly from the image’s Zinit checkout. Auto, Light and Dark set the preview terminal background. The guest runs the same post-load configuration shown in the editor, including both full palettes and any shared color overrides. The exported block leaves background detection to Jovial.

**Import .zshrc** reads a pasted snippet or a local file. If it finds Jovial markers, it parses only complete blocks, including those on opposite sides of the theme loader. Without markers it checks the entire input for supported assignments. Keep the marker strings in `export.ts` stable so existing files remain readable.

The parser accepts literal assignments, including quoted strings, optional `export`, and lists in parentheses. Only validated values reach the generator. The last valid assignment wins. Prompt order and priority share visibility, so only parts enabled in both lists remain visible when both are supplied. Outside the two palettes, the editor exports only overrides. Older mode assignments are accepted as preview preferences and omitted from the new block. A here-document or unfinished quote stops parsing the current block to avoid interpreting its contents as settings.

**Share** copies a URL with the settings in `#customization/1.…`. The encoder uses a preset as a starting point when that reduces the payload. It compresses the remaining assignments with Deflate and encodes the result as Base64url. Shared URLs contain no terminal input, history or files. Custom names and other text in the settings are visible to recipients.

Keep the v1 field IDs, tokens and preset definitions stable. When revising a preset, keep its previous values in the v1 dictionary in `share.ts` so existing links still load the same configuration. Run `bun test site/src` to check compatibility with published links.

The loading screen stays visible until Zsh has drawn its first prompt and xterm has processed the shell's readiness signal. Hack Nerd Font Mono is loaded before measuring the terminal, with a line height of 1 to keep the prompt's box-drawing lines connected. Font preparation runs automatically for development and website builds.

## Guest environment

The hostname is `unkernel` and every terminal runs as `zthxxx`. Each page load restores four tabs: `~/Project`, `~/Project/python-demo`, `~/Project/node-demo` and `~/Project/git-demo`. New tabs start in `~/Project`; tab labels show their sequence number and initial directory. Tab selection, extra tabs and window dimensions remain local to the current page.

The appearance button switches the page and terminal together, then restarts the entire demo with four fresh tabs. Jovial reads the terminal background through OSC 11 and selects its own light or dark prompt palette. The selected appearance is remembered in the browser.

The tabs share one Linux filesystem and have independent Zsh sessions, working directories, environment variables and output. The selected tab is displayed alone. Its preset buttons send commands to that session. Closing a tab closes its PTY; Restart all creates a fresh environment.

The terminal can be resized from its edges or corner, with a minimum of ten rows and approximately one third of the available width. Its width and height are kept as proportions, so browser resizing preserves the chosen size and restores it after a narrow viewport. Preset commands keep the full content width independently of the terminal. The resize corner also supports arrow keys and Home to restore the current responsive default size.

The command buttons above the terminal follow the selected tab. The examples below it use captures of Zsh running in the browser. Open an example to zoom in or compare its two views.

The environment includes:

- Zsh and Jovial, initialized through the repository's `examples/zinit.zshrc`
- Zinit, Oh My Zsh libraries and plugins, and zsh-completions
- curl, Git, Node.js 24, Python 3.14, tmux and zoxide
- `node-demo`, a Git repository with a modified file on `feat/greeting`
- `python-demo`, a Git repository with an untracked file and a ready-to-use Python virtual environment
- `git-demo`, a Git repository on `feat/preview` with a modified greeting file

The image excludes zsh-history-enquirer. Bun runs the build scripts on the host. Exact installed versions and source revisions are recorded in `runtime/manifest.json`.

The build copies Jovial from the current checkout and prepares the plugin cache ahead of time. Updating the theme or example configuration therefore updates the next deployed image. Plugin revisions and checksums are maintained in `image/sources.json`; after changing them, rebuild and run `pnpm verify:image`.

## Local terminal profiling

Run `pnpm dev` and open <http://127.0.0.1:5173/playground/terminal/> to compare full, lean and minimal shell configurations. The page shows browser and guest startup timings, raw Zsh function profiles, run history and JSON export. It is excluded from the production build.

The default preview uses the lean configuration with fast-syntax-highlighting and prebuilt completion caches. Automatic history suggestions are available in the full configuration in the local profiler. The image installs `~/.config/fsh/secondary_theme.zsh`, which loads the plugin's bundled `free` theme for nested commands and avoids a download during startup. The image build and offline verification check that the plugin uses that directory and that sourcing the file loads the `free` styles. See [Terminal startup performance](./PERFORMANCE.md) for measurements and command-line reproduction.

## Deployment

`.github/workflows/build.yml` installs the locked workspace, builds the image and site, and verifies the guest. Pushes to `master` publish `site/dist/` to the `gh-pages` branch and explicitly request a GitHub Pages build. The Pages source is `gh-pages` at `/`, with `jovial.zthxxx.me` as its custom domain.

GitHub Pages uses `coi-sw.js` to supply the cross-origin isolation headers required for shared memory. The first visit may reload once. Vite sends these headers directly for development and preview. The guest uses four CPUs on isolated desktops, two on mobile and one when shared memory is unavailable.

The deployment branch contains the generated site and its `CNAME`. It keeps only the current deployment commit. Browser traffic downloads static assets from Pages; guest execution runs on the visitor's device.

Kernel and SDK attribution and source links are distributed with the runtime assets. The unkernel kernel is GPL-2.0-only and its JavaScript SDK is MIT; see its [pinned source](https://github.com/pithings/unkernel/tree/8c60aa6) and the generated `runtime/NOTICE.txt`.
