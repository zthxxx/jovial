<h1 align="center">Jovial</h1>

<p align="center">
  <img src="https://img.shields.io/badge/-macOS-000000?logo=Apple&logoColor=ffffff" alt="Platform macOS" />
  <img src="https://img.shields.io/badge/-WSL-0078D4?logo=windows11&logoColor=ffffff" alt="Platform WSL" />
  <img src="https://img.shields.io/badge/-Debian-A80030?logo=debian&logoColor=ffffff" alt="Platform Debian" />
  <img src="https://img.shields.io/badge/-Ubuntu-E95420?logo=ubuntu&logoColor=ffffff" alt="Platform Ubuntu" />
  <img src="https://img.shields.io/badge/-CentOS-262577?logo=centos&logoColor=ffffff" alt="Platform CentOS" />
  <img src="https://img.shields.io/badge/-Rocky%20Linux-10B981?logo=rockylinux&logoColor=ffffff" alt="Platform Rocky Linux">
  <img src="https://img.shields.io/badge/-Arch%20Linux-1793D1?logo=archlinux&logoColor=ffffff" alt="Platform Arch Linux" />
</p>

<p align="center">
  <strong>A clean and fast ZSH theme with responsive design, providing simple yet powerful features</strong>
</p>

## Overview

<p align="center">
  <img src="./docs/jovial.png" alt="jovial" width="720">
</p>


Jovial is designed for users who want a straightforward ZSH experience without unnecessary complexity. Whether you're new to ZSH or an experienced user, Jovial offers an intuitive interface with helpful features that enhance your command-line workflow.

In our [100,000-file Git benchmark](#benchmark), Jovial prepared the next
prompt in **1.50 ms** while Git checked the working tree in the background.

<br />

⭐ **[Try _jovial_ online before you install →](https://jovial.zthxxx.me)** — a real Linux + Zsh terminal with **jovial**

<br />

## TOC

<p align="center">
  <span><strong>　·　</strong></span>
  <a href="#features--preview"><strong>Features</strong></a>
  <span>　/　</span>
  <a href="#plugins-integration"><strong>Plugins</strong></a>
  <span>　/　</span>
  <a href="#install"><strong>Install</strong></a>
  <span>　/　</span>
  <a href="#customization"><strong>Customization</strong></a>
  <span>　/　</span>
  <a href="#benchmark"><strong>Benchmark</strong></a>
  <span>　/　</span>
  <a href="#migration"><strong>Migration</strong></a>
  <span><strong>　·　</strong></span>
</p>

<br />

## Features & Preview

### Complete Feature Set

Jovial comes packed with useful features. Here's how it looks with all features enabled:

<p align="center">
  <img src="./docs/jovial-full-prompts.png" alt="jovial-full-prompts" width="900">
</p>


The description of each part:

<p align="center">
  <img src="./docs/jovial-description.png" alt="jovial-description" style="width: 100%; max-width: 1000px">
</p>



### Why two lines?

**Your next command starts where your eyes expect it.** A nested directory or a long branch name can push a one-line prompt halfway across the screen. Jovial keeps that changing context on the first line. The second line gives you a steady starting point near the left edge and room to type a long command.

### Responsive Design

Each part of the prompt is **"responsive"** to the terminal window's width, so you can safely use it in a narrow terminal.

<!-- ./docs/jovial-responsive-desigin.mp4 -->
<div><video controls muted autoplay loop src="https://user-images.githubusercontent.com/15135943/148246834-08ecbbfc-6d0e-4c25-96b5-3638b32a4a28.mp4"></video></div>



### Git status and operations

Jovial shows your branch, tag or commit and flags a merge, rebase or
cherry-pick in progress. You can start typing while Git checks for changes.
When the result arrives, Zsh **redraws the prompt in place** without
forking another process or disturbing your command.

<p align="center">
  <img src="./docs/jovial-git-actions.png" alt="jovial-git-actions" width="860">
</p>


### Development Environment Detection

Jovial shows the first matching tool version on line one. It recognizes
Bun, Node.js, Go, Python, PHP, Java, Rust and Terraform.

<p align="center">
  <img src="./docs/jovial-develop-env-detect.png" alt="jovial-develop-env-detect" width="740">
</p>

#### Active tool environments

Line two shows active environments together. If you use Python scripts to
manage infrastructure, you can see both your virtual environment and the
Terraform workspace before you run a command.

```text
╭─[dev] as alice in ~/infra using Terraform 1.14.0
╰──➤ (.venv, staging) terraform plan
```

You can [reorder the tools](https://jovial.zthxxx.me/#customization) to put
the workspace first. For Conda, run `conda config --set changeps1 false`
to keep Conda from adding its own prompt.

### Show Execution Elapsed Time

<p align="center">
  <img src="./docs/jovial-exec-elapsed.png" alt="jovial-exec-elapsed" width="600">
</p>


## Plugins Integration

Jovial works on its own. For a fuller shell setup, see the [Zinit](./examples/zinit.zshrc) and [Antigen](./examples/antigen.zshrc) examples.

- **[jovial](https://github.com/zthxxx/jovial/blob/master/jovial.plugin.zsh)**: Jovial plugin defines some utility functions and aliases. You can see them in [jovial.plugin.zsh](https://github.com/zthxxx/jovial/blob/master/jovial.plugin.zsh)
- **[git](https://github.com/ohmyzsh/ohmyzsh/tree/master/plugins/git)**: Short aliases for commonly used commands
- **[zoxide](https://github.com/ajeetdsouza/zoxide)**: It remembers which directories you use most frequently, so you can "jump" to them in just a few keystrokes.
- **[bgnotify](https://github.com/ohmyzsh/ohmyzsh/tree/master/plugins/bgnotify)**: Background notifications for long-running commands
- **[zsh-history-enquirer](https://github.com/zthxxx/zsh-history-enquirer)**: Widget for history searching, enhances `Ctrl+R`
- **[zsh-autosuggestions](https://github.com/zsh-users/zsh-autosuggestions)**: Shell auto-completion
- **[zsh-syntax-highlighting](https://github.com/zsh-users/zsh-syntax-highlighting)**: User input syntax highlighting

<br />

## Install

Copy this request into your coding agent:

> Read https://github.com/zthxxx/jovial/blob/master/README.md and install the Jovial Zsh theme using the method that fits my current setup. Keep my existing plugins and settings.

To install it yourself, choose **one** method below. Jovial needs **Zsh 5.3 or newer**. Open a new Zsh session after installation.

### installer.sh

Run this in your own account with Bash, curl, and Git installed.

```bash
curl -fsSL https://raw.githubusercontent.com/zthxxx/jovial/master/installer.sh | bash
```

The [installer](./installer.sh) reads `${ZDOTDIR:-$HOME}/.zshrc` and adapts to your setup.

- **Oh My Zsh** — installs the theme and companion plugin in your custom directory, selects Jovial and preserves your plugin list.
- **Zinit or Antigen** — adds the declarations for your manager to load on the next start.
- **Plain Zsh** — installs the theme under `~/.config/jovial/` and sources it from your startup file.

The installer backs up an existing startup file before editing it. Running it again keeps a single Jovial entry. If it cannot safely edit the file, it stops and prints instructions for a manual installation. Your login shell and other packages stay unchanged.

### Install with [Zinit](https://github.com/zdharma-continuum/zinit)

Add this to your `.zshrc` after loading Zinit. Remove any previous theme declaration.

```zsh
zinit light-mode depth=1 multisrc='*.plugin.zsh' for zthxxx/jovial
```

See the [complete Zinit example](./examples/zinit.zshrc) for optional plugins.

### Install with [Antigen](https://github.com/zsh-users/antigen)

Replace your theme declaration with these lines **before** the existing `antigen apply` in your `.zshrc`.

```zsh
antigen theme zthxxx/jovial
antigen bundle zthxxx/jovial
```

See the [complete Antigen example](./examples/antigen.zshrc) for setup and plugin order.

### Plain Zsh without Oh My Zsh

Download the theme once in your terminal.

```bash
mkdir -p "$HOME/.config/jovial"
curl -fsSL https://raw.githubusercontent.com/zthxxx/jovial/master/jovial.zsh-theme -o "$HOME/.config/jovial/jovial.zsh-theme"
```

Then add this line to your `.zshrc`.

```zsh
source "$HOME/.config/jovial/jovial.zsh-theme"
```

### Upgrade

Use your plugin manager’s update command for Zinit or Antigen. For Oh My Zsh or plain Zsh, rerun the installer or repeat the manual download. Check the installed version with `echo "$JOVIAL_VERSION"` and see the [changelog](./CHANGELOG.md) and [migration notes](#migration).

<br />

## Customization

> [!TIP]
> **[Open the Jovial online editor →](https://jovial.zthxxx.me/#customization)**
>
> Pick a preset, try its light and dark colors, and adjust the prompt in a live Zsh terminal. Copy the settings from the `.zshrc` tab or use **Share** to send someone an editable link.

Use **Ctrl/⌘ + Z** to undo an edit and **Ctrl/⌘ + Shift + Z** to redo it. History lasts until you reload. Anyone with a shared link can read the settings it contains.

To edit an existing setup, choose **Import .zshrc** and paste your settings or select your local `.zshrc` file. The editor reads it in your browser without uploading or running it. Review the normalized code and skipped lines, then choose **Apply settings** to update the preview.

**Auto**, **Light** and **Dark** control the preview. Both **Copy code** and **Copy for Agent** include the complete light and dark palettes in one block. Paste it into `~/.zshrc` immediately after loading Jovial. Keep the begin and end comments so the editor can find the block next time.

Jovial detects your terminal background at startup. If an older configuration sets `JOVIAL_THEME_MODE`, remove that assignment to restore automatic detection.

These variables are designed for customization:
- [`JOVIAL_THEME_MODE` / `JOVIAL_THEME_DETECT_TIMEOUT`](#automatic-light--dark-detection)
- [`JOVIAL_SYMBOL`](#symbols)
- [`JOVIAL_PALETTE` / `JOVIAL_PALETTE_DARK` / `JOVIAL_PALETTE_LIGHT`](#colors)
- [`JOVIAL_PROMPT_ORDER`](#order-of-parts)
- [`JOVIAL_PROMPT_PRIORITY`](#priority-of-parts)
- [`JOVIAL_AFFIXES`](#affixes)
- [`JOVIAL_EXEC_THRESHOLD_SECONDS`](#execute-elapsed)
- [`JOVIAL_DEV_ENV_DETECT_FUNCS`](#detect-development-environment)
- `DISABLE_UNTRACKED_FILES_DIRTY=true` ignores untracked files when checking Git status.


You can find their default values in [jovial.zsh-theme](https://github.com/zthxxx/jovial/blob/master/jovial.zsh-theme) (`~/.oh-my-zsh/custom/themes/jovial.zsh-theme`)

### Symbols

All the default symbols are defined as:

```zsh
JOVIAL_SYMBOL=(
    corner.top    '╭─'
    corner.bottom '╰─'

    git.dirty '✘✘✘'
    git.clean '✔'

    arrow '─➤'
    arrow.git-clean '(๑˃̵ᴗ˂̵)و'
    arrow.git-dirty '(ﾉ˚Д˚)ﾉ'
)
```

You can override symbols by assigning the variable with a key in `JOVIAL_SYMBOL`, such as arrows:

```zsh
# ~/.zshrc

JOVIAL_SYMBOL[arrow]='->'
JOVIAL_SYMBOL[arrow.git-clean]='->'
JOVIAL_SYMBOL[arrow.git-dirty]='->'
```


### Automatic Light / Dark Detection

Since **v2.6**, jovial ships **two palettes** — one tuned for a dark terminal
background and one for a light background — and picks the right one automatically.

Jovial resolves the active theme mode from the fastest source available:

1. If `JOVIAL_THEME_MODE` is already set (env var or in `~/.zshrc`), it is trusted
   as-is and **no** detection is performed.
2. Else, if the terminal exports `COLORFGBG` (e.g. iTerm2, rxvt, Konsole), its
   background index decides the mode instantly — a zero-cost hint, no terminal
   round-trip. This is preferred for terminals (like iTerm2) that are slow to
   answer the OSC query below.
3. Else, the terminal is asked for its actual background color (an
   [OSC 11](https://invisible-island.net/xterm/ctlseqs/ctlseqs.html) query):
   the query is **sent when the theme file is sourced** and its reply is
   **collected at the first prompt**, so the round-trip overlaps the rest of
   your `~/.zshrc` instead of delaying the first prompt. The perceived luminance
   of the reply resolves `light` or `dark`.
4. If none of the above resolve (terminal never answers, shell isn't
   interactive), it falls back to `dark`.

In a **non-interactive** shell (scripts, pipelines, no tty) only the two env
checks above ever run — no query, no waiting, no subprocess.

```zsh
# ~/.zshrc — force a mode and skip detection entirely
JOVIAL_THEME_MODE=light    # or: dark

# optional: the "first paint budget" in seconds (see below)
JOVIAL_THEME_DETECT_TIMEOUT=0.3
```

Notes:

- `JOVIAL_THEME_DETECT_TIMEOUT` (default `0.3`s) is the **first paint budget**
  — a hard cap on how long the first prompt may wait. Everything slow — the
  background reply, the git status check, and the dev-env probe — races **in
  parallel** inside this one shared window: whatever finishes in time joins
  the first render synchronously; whatever doesn't keeps running and
  **rerenders the prompt** the moment it completes. So a slow `git status` in
  a huge repo or a mute terminal can delay the first prompt by at most the
  budget — never longer, and never stacked. A responsive terminal spends
  (almost) none of it, since its reply already arrived while `~/.zshrc` was
  loading.
- A reply that arrives only **after** the budget is still handled: a
  line-editor guard quietly swallows it (no `11;rgb:...` garbage on your
  command line) and switches the palette on the spot.
- The detection is careful with the tty: the reply is captured with `sysread`
  (raw `read(2)`), the tty briefly switches to `-icanon -echo` via `stty`
  (^C still works: ISIG stays on) so the reply is never echoed to the screen. Keystrokes typed
  before the first prompt are carefully separated from the reply and
  **replayed**, not eaten. The per-prompt render path stays subprocess-free.
- No `stty` at all (busybox builds without the applet — e.g. **OpenWrt**
  routers — or minimal containers)? Detection still works: the query then runs
  synchronously at the first prompt with nothing but the `read` builtin, which
  switches the tty by itself. Same result; the first prompt just pays one
  terminal round-trip (still capped by the budget) instead of overlapping it
  with `~/.zshrc`.
- For a fast local terminal, put `zstyle ':jovial:theme' builtin-query yes`
  **before loading Jovial**. This keeps automatic detection and skips all three
  `stty` calls. The [live demo](https://jovial.zthxxx.me/) uses this setting.
  Over a slow connection, the default early query can reach the first prompt sooner.
- Because it asks the **terminal emulator** (not the OS), it works the same when
  running over **SSH** or **inside a Docker container** — the query reaches the
  real terminal at the far end of the pty.
- Tested with **iTerm2**, **VSCode terminal (xterm.js)**, **Ghostty**, and
  **Kitty**. (Under `tmux`/`screen`, passthrough may block the query; jovial then
  falls back to dark — just set `JOVIAL_THEME_MODE` explicitly.)

### Colors

In the [prompt editor](https://jovial.zthxxx.me/#customization), click a swatch to pick a terminal color from 0 to 255. The exported setting keeps its color number, such as `%F{86}`. Use the link button to share a color across light and dark terminals, or unlink it to restore the two individual colors.

Colors live in two palettes, `JOVIAL_PALETTE_DARK` and `JOVIAL_PALETTE_LIGHT`,
which share the same keys. After the mode is resolved, jovial copies the matching
one into `JOVIAL_PALETTE`, so anything that reads `JOVIAL_PALETTE[...]` keeps
working unchanged.

Override a single key in whichever palette you want to tweak — same style as
`JOVIAL_SYMBOL` above:

```zsh
# ~/.zshrc
JOVIAL_PALETTE_DARK[path]='%B%F{220}'
JOVIAL_PALETTE_LIGHT[path]='%B%F{208}'
```

> **Backward compatibility:** the legacy single `JOVIAL_PALETTE` still works. Any
> key you set on it (the pre-v2.6 way) is migrated into **both** palettes on the
> first prompt, so it keeps taking effect regardless of the detected mode. See
> [Migration](#from-v25-to-v26).

The default dark palette is defined as:

```zsh
# jovial theme colors mapping
# use `sheet:color` plugin function to see the color table
# https://zsh.sourceforge.io/Doc/Release/Prompt-Expansion.html#Visual-effects
JOVIAL_PALETTE_DARK=(
    # hostname
    host '%F{157}'

    # common user name
    user '%F{253}'

    # only root user
    root '%B%F{203}'

    # current work dir path
    path '%B%F{227}%}'

    # git status info (dirty or clean / rebase / merge / cherry-pick)
    git '%F{159}'

    # virtual env activate prompt for tool
    venv '%F{159}'

    # current time when prompt render, pin at end-of-line
    time '%F{254}'

    # elapsed time of last command executed
    elapsed '%F{222}'

    # exit code of last command
    exit.mark '%F{246}'
    exit.code '%B%F{203}'

    # 'conj.': short for 'conjunction', like as, at, in, on, using
    conj. '%F{102}'

    # shell typing area pointer
    typing '%F{252}'

    # for other common case text color
    normal '%F{252}'

    success '%F{040}'
    error '%F{203}'

    # development environment version tags
    dev-env.node '%F{120}'
    dev-env.golang '%F{086}'
    dev-env.python '%F{123}'
    dev-env.php '%F{105}'
    dev-env.bun '%F{223}'
    dev-env.java '%F{215}'
    dev-env.rust '%F{209}'
    dev-env.terraform '%F{147}'
)
```

And the default light palette (darker, more saturated tones for contrast on a
bright background):

```zsh
JOVIAL_PALETTE_LIGHT=(
    host '%F{34}'
    user '%F{241}'
    root '%B%F{160}'
    path '%B%F{214}'
    git '%F{75}'
    venv '%F{30}'
    time '%F{242}'
    elapsed '%F{130}'
    exit.mark '%F{102}'
    exit.code '%B%F{160}'
    conj. '%F{102}'
    typing '%F{102}'
    normal '%F{102}'
    success '%F{28}'
    error '%F{160}'

    dev-env.node '%F{35}'
    dev-env.golang '%F{30}'
    dev-env.python '%F{25}'
    dev-env.php '%F{56}'
    dev-env.bun '%F{130}'
    dev-env.java '%F{166}'
    dev-env.rust '%F{124}'
    dev-env.terraform '%F{55}'
)
```

**🧐 Feeling overwhelmed with those variables and numbers?**

Well, `%B` sets the font to **bold** style,

and `%F{xxx}` / `%K{xxx}` is the color sheet for **font** / **background**.

For example, `%F{015}` sets the font color to "white", and  `%F{123}` sets the font color close to "cyan".

Quick reference:

```text
%F{xxx}    => foreground color (text color)
%K{xxx}    => background color (color-block)
%B         => **bold**
%U         => underline
```


**🤓 So, where is the color sheet?**

You can run the `sheet:color` function, which is in [jovial.plugin.zsh](https://github.com/zthxxx/jovial/blob/master/jovial.plugin.zsh), to display the color sheet in your terminal.

It will look like this:

<p align="center">
  <img alt="color sheet" src="https://user-images.githubusercontent.com/15135943/143198898-2cf1225c-47e4-4860-95db-2dc29ad1436e.png" width="800">
</p>

### Order of Parts

Prompt parts display order can be configured with `JOVIAL_PROMPT_ORDER`. Items are displayed from left to right in the Jovial theme at the first line.

Defaults are:

```zsh
JOVIAL_PROMPT_ORDER=( host user path dev-env git-info )
```

### Priority of Parts

In the `responsive design`, prompt parts can be set with a priority list using `JOVIAL_PROMPT_PRIORITY`.

Items are prioritized from high to low, deciding whether to still display while the terminal width is insufficient.

Defaults are:

```zsh
JOVIAL_PROMPT_PRIORITY=(
    path
    git-info
    user
    host
    dev-env
)
```

> The highest priority element will always be displayed.
>
> `current-time` will always auto-detect remaining spaces; it's the lowest priority.

You can change the order of them to obtain different effects of responsive design.

If you want to disable some parts, just remove them from the priority list.

### Affixes

Affixes of the Jovial prompt parts can be overridden in the same way as above.

Defaults are:

```zsh
JOVIAL_AFFIXES=(
    host.prefix            '${JOVIAL_PALETTE[normal]}['
    # hostname/username use `Prompt-Expansion` syntax by default
    # but you can override it with a simple constant string
    hostname               '${(%):-%m}'
    host.suffix            '${JOVIAL_PALETTE[normal]}] ${JOVIAL_PALETTE[conj.]}as'

    user.prefix            ' '
    username               '${(%):-%n}'
    user.suffix            ' ${JOVIAL_PALETTE[conj.]}in'

    path.prefix            ' '
    current-dir            '%~'
    path.suffix            ''

    dev-env.prefix         ' '
    dev-env.suffix         ''

    git-info.prefix        ' ${JOVIAL_PALETTE[conj.]}on ${JOVIAL_PALETTE[normal]}('
    git-info.suffix        '${JOVIAL_PALETTE[normal]})'

    venv.prefix            ' ${JOVIAL_PALETTE[normal]}('
    venv.suffix            '${JOVIAL_PALETTE[normal]})'

    exec-elapsed.prefix    ' ${JOVIAL_PALETTE[elapsed]}~'
    exec-elapsed.suffix    ' '

    exit-code.prefix       ' ${JOVIAL_PALETTE[exit.mark]}exit:'
    exit-code.suffix       ' '

    current-time.prefix    ' '
    # datetime format provide by [`strftime(3)`](https://www.man7.org/linux/man-pages/man3/strftime.3.html)
    current-time.dynamic   '%H:%M:%S'
    current-time.suffix    ' '
)
```

Note that all `JOVIAL_AFFIXES` variable values wrapped in `${...}` will be subject to `shell Prompt-Expansion` once at first load as `zsh prompt`. **The exception to this is current-time.dynamic, which is expanded on every prompt re-draw.**

So keep **Single Quotes** for the values you want to override in your `.zshrc` file:

```zsh
# ~/.zshrc
JOVIAL_AFFIXES[user.suffix]=' ${JOVIAL_PALETTE[conj.]}in'
```

And you can use **Double Quotes** in your terminal to see the effect immediately for adjusting the theme.

```zsh
# in terminal
$ JOVIAL_AFFIXES[user.suffix]=" ${JOVIAL_PALETTE[conj.]}in"
```

To set the time formatter string, you can set:

```zsh
# ~/.zshrc

# 24 hour format (default)
JOVIAL_AFFIXES[current-time.dynamic]='%H:%M:%S'

# 12 hour format
JOVIAL_AFFIXES[current-time.dynamic]='%I:%M:%S %p'
```

<p align="center">
  <img src="./docs/jovial-time-formatting.png" alt="jovial-time-formatting" width="600">
</p>

### Execute Elapsed

Default is:

```zsh
JOVIAL_EXEC_THRESHOLD_SECONDS=4
```

This threshold is the number of seconds for the last command's execution elapsed time. It will pin the info if the threshold is reached.

Set to `-1` if you want to disable displaying the time.

<p align="center">
  <img src="./docs/jovial-exec-elapsed.png" alt="jovial-exec-elapsed" width="600">
</p>

### Detect Development Environment

`JOVIAL_DEV_ENV_DETECT_FUNCS` controls both version priority and the order
of active environments. Jovial searches the current directory and its
parents, stopping before your home directory or a top-level directory.
The default order puts Bun ahead of Node.js because many Bun projects
also have a `package.json`.

| Detector | Project markers |
| --- | --- |
| `@jov.prompt-bun-version` | `bun.lock`, `bun.lockb`, `bunfig.toml` |
| `@jov.prompt-node-version` | `package.json` |
| `@jov.prompt-golang-version` | `go.mod` |
| `@jov.prompt-python-version` | `requirements.txt`, or a `venv` directory when activated |
| `@jov.prompt-php-version` | `composer.json` |
| `@jov.prompt-java-version` | `pom.xml`, `build.gradle`, `settings.gradle`, their Gradle Kotlin equivalents, `.java-version` |
| `@jov.prompt-rust-version` | `Cargo.toml`, `rust-toolchain.toml`, `rust-toolchain` |
| `@jov.prompt-terraform-version` | `*.tf`, `*.tf.json`, `.terraform.lock.hcl`, or a local workspace file |

To show only Terraform and Python, with the workspace first, put this
after loading Jovial in `~/.zshrc`:

```zsh
JOVIAL_DEV_ENV_DETECT_FUNCS=(
    @jov.prompt-terraform-version
    @jov.prompt-python-version
)
```

This produces `(staging, .venv)` when both are active. Python uses the
non-base Conda environment or the name of the active virtualenv. Terraform
uses [`TF_WORKSPACE`](https://developer.hashicorp.com/terraform/cli/config/environment-variables#tf_workspace)
first, then the `environment` file in `TF_DATA_DIR` (normally `.terraform`).
In a Terraform project the fallback is `default`. Reading the file picks up
workspace changes at the next prompt without running `terraform workspace show`.

The existing `venv` color and `venv.prefix` and `venv.suffix` affixes style
the whole group. Hide `dev-env` in the prompt layout to keep the environments
without running version commands. Set `JOVIAL_DEV_ENV_DETECT_FUNCS=()` to
disable both. If you already set an explicit list, add the new detectors
you want to use.

#### Add your own tool

Register a function that prints a version segment, or prints nothing to let
the next detector run. Both the project markers and the environment getter
are optional.

```zsh
detect-ruby() {
    local version
    version=$(ruby --version 2>/dev/null) || return 1
    version=${version#ruby }
    print -r -- "using Ruby ${version%% *}"
}

ruby-environment() {
    REPLY=${RAILS_ENV-}
}

JOVIAL_DEV_ENV_DETECT_FUNCS+=( detect-ruby )
JOVIAL_DEV_ENV_MARKERS[detect-ruby]='Gemfile .ruby-version'
JOVIAL_TOOL_ENV_FUNCS[detect-ruby]=ruby-environment
```

`JOVIAL_DEV_ENV_MARKERS` takes space-separated filenames. Without markers,
the version function runs its own checks in an isolated worker. The
environment getter runs in the current shell on each prompt, even when
another tool supplies the version. It receives the matching path as `$1`
or an empty string. Keep it fast and set `REPLY` to the label or leave it
empty to hide it.


### Font Recommended

(No need to install any specific fonts; these usually come with the OS)

- `Monaco` in iTerm2
- `Menlo` in VSCode
- `JetBrains Mono` in JetBrains IDEs

Just the most common monospaced fonts, no need for any special font.

> NOTE: Also remember to set the font line-height to 1.0

### Advanced Configuration

Jovial redraws the prompt without forking. It only starts a built-in version
check when a matching project file exists and the runtime segment is enabled.
Custom detectors still run in isolation because they can change shell state.

To keep the branch name without scanning the working tree, put this **after
loading Jovial** in `~/.zshrc`:

```zsh
JOVIAL_SYMBOL[git.clean]=''
JOVIAL_SYMBOL[git.dirty]=''
JOVIAL_SYMBOL[arrow.git-clean]=${JOVIAL_SYMBOL[arrow]}
JOVIAL_SYMBOL[arrow.git-dirty]=${JOVIAL_SYMBOL[arrow]}
```

With these settings Jovial reads a regular branch directly from `HEAD`.
Detached HEADs and reftable repositories still need Git to resolve the name.
Different clean and dirty arrows require a status check even if you hide
`git-info`. To keep those indicators but ignore untracked files, set
`DISABLE_UNTRACKED_FILES_DIRTY=true`.

<br />

## Benchmark

**New prompt** measures the work Zsh does after a command finishes, including
starting any background checks. **Redraw** measures how long Zsh takes to
expand the prompt again once the results are ready.

| Directory | Operation | Median | 95th percentile |
| --- | --- | ---: | ---: |
| Empty directory | New prompt | 0.71 ms | 0.90 ms |
| Empty directory | Redraw | 0.09 ms | 0.10 ms |
| 100,000 tracked files | New prompt | **1.50 ms** | 1.75 ms |
| 100,000 tracked files | Redraw | **0.15 ms** | 0.18 ms |

We tested [Jovial at 1fc6b00](https://github.com/zthxxx/jovial/tree/1fc6b00)
on an Apple M5 Pro running macOS and Zsh 5.9 at 120 columns. The Git
repository had one unstaged change. Each row covers 100 samples after one
warm-up. The timer excludes shell startup, the wait for background checks
and terminal painting.

Run `zsh -f /path/to/jovial/dev/benchmark.zsh` in your own project or
`task bench` in the Jovial checkout. The [benchmark](./dev/benchmark.zsh)
waits for each check to finish before starting the next sample.

<br />


## Changelog

See [CHANGELOG.md](./CHANGELOG.md)

<br />

## Migration

> Run `echo ${JOVIAL_VERSION}` in the terminal to see what version you are using now.

### From v1 to v2

There are some breaking changes for customization.

Some customized variables and functions have been renamed:

- Variable `JOVIAL_ARROW` => `JOVIAL_SYMBOL[arrow]`
- Function `_jov_type_tip_pointer` => `@jov.typing-pointer`
- Arrows can now be replaced with variables `JOVIAL_SYMBOL[arrow.git-clean]` and `JOVIAL_SYMBOL[arrow.git-dirty]`
- Some keys in `JOVIAL_PROMPT_PRIORITY` have been renamed: `git_info` => `git-info`, `dev_env` => `dev-env`

### From v2.5 to v2.6

v2.6 adds [automatic light / dark detection](#automatic-light--dark-detection)
and splits the colors into two palettes. **Nothing breaks** — existing configs
keep working:

- The legacy `JOVIAL_PALETTE[...]` overrides are still honored: each key you set
  is migrated into **both** `JOVIAL_PALETTE_DARK` and `JOVIAL_PALETTE_LIGHT` on
  the first prompt, so your colors apply regardless of the detected mode.
- To opt into per-mode colors, set keys on `JOVIAL_PALETTE_DARK` /
  `JOVIAL_PALETTE_LIGHT` instead.
- To disable detection, set `JOVIAL_THEME_MODE=dark` (or `light`) in `~/.zshrc`.
- The dev-env version tag colors moved from hardcoded values into palette keys:
  `dev-env.node`, `dev-env.golang`, `dev-env.python`, `dev-env.php`.

<br />

## Author

**Jovial** © [zthxxx](https://github.com/zthxxx), Released under the **[MIT](./LICENSE)** License.

> Blog [@zthxxx](https://blog.zthxxx.me) · GitHub [@zthxxx](https://github.com/zthxxx)
