#!/usr/bin/env zsh

setopt ERR_EXIT
local theme=${1:-${0:A:h}/../../jovial.zsh-theme}
theme=${theme:A}
local current=$PWD sandbox
sandbox=$(mktemp -d)
trap 'cd -- "$current"; rm -rf -- "$sandbox"' EXIT
export HOME=${sandbox:A} JOVIAL_THEME_MODE=dark
unset VIRTUAL_ENV CONDA_DEFAULT_ENV TF_DATA_DIR TF_WORKSPACE GIT_DIR JAVA_BANNER FAIL_RUST
mkdir -p "$HOME"/{bin,app/sub,infra/sub,'shared data',empty}
cd "$HOME/app"
source "$theme"

# Keep the real async probe. A second CLI call (e.g. terraform workspace show)
# is a regression even when the visible text is correct.
for tool in java rustc bun node terraform; do
    cat > "$HOME/bin/$tool" <<'STUB'
#!/bin/sh
tool=${0##*/}
printf '%s %s\n' "$tool" "$*" >> "$HOME/calls"
case "$tool" in
    java) printf '%s\n' 'Picked up JAVA_TOOL_OPTIONS: -Xmx1g' "${JAVA_BANNER:-openjdk version \"21.0.4\" 2024-07-16}" 'OpenJDK Runtime Environment' >&2 ;;
    rustc)
        [ "$RUSTUP_AUTO_INSTALL" = 0 ] || exit 2
        if [ -n "$FAIL_RUST" ]; then
            echo 'rustup: no default toolchain configured' >&2
            exit 1
        fi
        echo 'rustc 1.85.0 (4d91de4e4 2025-02-17)'
        ;;
    bun) echo 1.4.1 ;;
    node) echo v24.0.1 ;;
    terraform) printf '%s\n' 'Terraform v1.12.2' 'on linux_arm64' ;;
esac
STUB
    chmod +x "$HOME/bin/$tool"
done

local -i failed=0
probe() {
    local label=$1 version=$2 environment=$3 command_line=$4
    local -a path=( "$HOME/bin" )
    : > "$HOME/calls"
    @jov.prompt-prepare || exit 1
    @jov.first-paint-window $(( EPOCHREALTIME + 2 )) || :
    setopt local_options extended_glob
    local raw="${jovial_parts[dev-env]}|${jovial_parts[venv]}"
    local actual="${(%)raw}"
    actual="${actual//$'\e'\[[0-9;]#m/}"
    actual="${actual/ v/ }"
    [[ -z $version || $version == '['* ]] || version="using $version"
    local expected="${version:+ $version}|${environment:+ ($environment)}"
    local calls=$(<"$HOME/calls")
    if [[ $actual == "$expected" && $calls == "$command_line" ]] && (( ! ${#jovial_async_jobs} )); then
        print -r -- "[PASS] $label"
    else
        print -ru2 -- "[FAIL] $label: expected <$expected> <$command_line>, got <$actual> <$calls>"
        (( ++failed ))
    fi
}

local -a defaults=( "${JOVIAL_DEV_ENV_DETECT_FUNCS[@]}" )
: > pom.xml
cd sub
probe 'Maven ancestor, OpenJDK stderr' 'Java 21.0.4' '' 'java -version'
cd ..
mv pom.xml build.gradle.kts
JAVA_BANNER='java version "1.8.0_321"' probe 'Gradle Kotlin, Oracle Java' 'Java 1.8.0_321' '' 'java -version'
mv build.gradle.kts Cargo.toml
probe 'Rust compiler without build metadata' 'Rust 1.85.0' '' 'rustc --version'
FAIL_RUST=1 probe 'failed Rust lookup clears the cached version' '' '' 'rustc --version'
mv Cargo.toml package.json
probe 'Node without Bun metadata' 'node 24.0.1' '' 'node -v'
wrapped-node() { @jov.prompt-node-version }
JOVIAL_DEV_ENV_DETECT_FUNCS=( wrapped-node )
probe 'custom detector calls a built-in without arguments' 'node 24.0.1' '' 'node -v'
JOVIAL_DEV_ENV_DETECT_FUNCS=( "${defaults[@]}" )
for marker in bun.lock bun.lockb bunfig.toml; do
    : > "$marker"
    probe "$marker takes priority over package.json" 'Bun 1.4.1' '' 'bun --version'
    rm "$marker"
done
: > bun.lock
JOVIAL_DEV_ENV_DETECT_FUNCS=( @jov.prompt-node-version @jov.prompt-bun-version )
probe 'user prefers Node over Bun' 'node 24.0.1' '' 'node -v'

JOVIAL_DEV_ENV_DETECT_FUNCS=( "${defaults[@]}" )
cd "$HOME/infra"
probe 'no Terraform configuration' '' '' ''
mkdir 'my data'
print -rn -- sandbox > 'my data/environment'
TF_DATA_DIR='my data' probe 'relative data directory without configuration files' 'Terraform 1.12.2' sandbox 'terraform version'
probe 'relative override removed' '' '' ''
: > .ignore.tf
setopt globdots
probe 'hidden files are not Terraform configurations' '' '' ''
unsetopt globdots
: > 'main infra.tf'
probe 'first .tf added in place, implicit workspace' 'Terraform 1.12.2' default 'terraform version'
rm 'main infra.tf'
probe 'last .tf removed in place' '' '' ''
: > network.tf.json
probe 'JSON configuration without initialization' 'Terraform 1.12.2' default 'terraform version'
mkdir .terraform
print -rn -- staging > .terraform/environment
probe 'workspace without a trailing newline' 'Terraform 1.12.2' staging 'terraform version'
cd sub
probe 'nested directory uses the project workspace' 'Terraform 1.12.2' staging 'terraform version'
print -rn -- preview > ../.terraform/environment
probe 'workspace change without cd' 'Terraform 1.12.2' preview 'terraform version'
cd ..
mv "$HOME/bin/terraform" "$HOME/terraform"
probe 'workspace survives missing CLI' '[need Terraform]' preview ''
mv "$HOME/terraform" "$HOME/bin/terraform"
export VIRTUAL_ENV="$HOME/python/.venv"
probe 'Python and Terraform together' 'Terraform 1.12.2' '.venv, preview' 'terraform version'
export TF_DATA_DIR="$HOME/shared data"
print -r -- sandbox > "$TF_DATA_DIR/environment"
probe 'alternate Terraform data directory' 'Terraform 1.12.2' '.venv, sandbox' 'terraform version'
export TF_WORKSPACE=review
: > package.json
probe 'first version only, all active environments' 'node 24.0.1' '.venv, review' 'node -v'
JOVIAL_DEV_ENV_DETECT_FUNCS=( @jov.prompt-terraform-version @jov.prompt-python-version )
probe 'reordered environments and explicit workspace' 'Terraform 1.12.2' 'review, .venv' 'terraform version'
JOVIAL_PROMPT_ORDER=( path )
probe 'hidden versions still show environments without a command' '' 'review, .venv' ''
JOVIAL_DEV_ENV_DETECT_FUNCS=( @jov.prompt-python-version )
CONDA_DEFAULT_ENV=analytics probe 'registered Conda environment' '' analytics ''
JOVIAL_DEV_ENV_DETECT_FUNCS=()
probe 'no registered environments' '' '' ''

cd "$HOME/empty"
unset VIRTUAL_ENV TF_DATA_DIR
JOVIAL_PROMPT_ORDER=( path dev-env )
JOVIAL_DEV_ENV_DETECT_FUNCS=( "${defaults[@]}" )
probe 'explicit workspace outside a project' '' review ''
unset TF_WORKSPACE
CONDA_DEFAULT_ENV=base probe 'no stale workspace or base Conda label' '' '' ''
TF_WORKSPACE='review%F{1}\nqa' probe 'literal percent and backslash in a workspace' '' 'review%F{1}\\nqa' ''
@jov.render-prompt
[[ ${(%)jovial_rendered} == *'review%F{1}\nqa'* ]] || exit 1

my-version() { print -r -- 'using Example 2' }
my-environment() { REPLY=local }
JOVIAL_DEV_ENV_DETECT_FUNCS+=( my-version )
JOVIAL_DEV_ENV_MARKERS[my-version]='example.lock example.toml'
JOVIAL_TOOL_ENV_FUNCS[my-version]=my-environment
probe 'custom active environment independent of version detection' '' local ''
: > example.toml
probe 'custom marker, version and environment' 'Example 2' local ''
export TF_WORKSPACE=staging VIRTUAL_ENV="$HOME/python/.venv"
: > main.tf
JOVIAL_DEV_ENV_DETECT_FUNCS=( @jov.prompt-python-version my-version @jov.prompt-terraform-version )
probe 'custom version wins, environment between Python and Terraform' 'Example 2' '.venv, local, staging' ''
JOVIAL_DEV_ENV_DETECT_FUNCS=( @jov.prompt-terraform-version my-version @jov.prompt-python-version )
probe 'Terraform wins, environment order reversed' 'Terraform 1.12.2' 'staging, local, .venv' 'terraform version'

(( !failed ))
