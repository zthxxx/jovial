#!/usr/bin/env zsh
# Exercise the real worker and the synchronous no-worker paths against a
# private project tree. A checkout's package.json would mask other detectors.
local theme=${1:-${0:A:h}/../../jovial.zsh-theme}
theme=${theme:A}
local current=$PWD
local sandbox
sandbox=$(mktemp -d) || exit 1
trap 'cd -- "$current"; rm -rf -- "$sandbox"' EXIT
export HOME="$sandbox" JOVIAL_THEME_MODE=dark
unset VIRTUAL_ENV
mkdir -p "$HOME/bin" "$HOME/project/sub directory" || exit 1
cd "$HOME" || exit 1
source "$theme" || exit 1

typeset -i failed=0 workers=0
functions[@test.async]=$functions[@jov.async]
@jov.async() {
    [[ $1 != dev-env ]] || (( ++workers ))
    @test.async "$@"
}

check() {
    if [[ $2 == "$3" ]]; then
        print -r -- "[PASS] $1"
    else
        print -ru2 -- "[FAIL] $1: expected <$2> got <$3>"
        (( ++failed ))
    fi
}

probe() {
    workers=0
    @jov.prompt-prepare
    @jov.first-paint-window $(( EPOCHREALTIME + 2 ))
    check "$1 / workers" "$2" "$workers"
    check "$1 / prompt" "$3" "${jovial_parts[dev-env]}"
}

stub() {
    print -rl -- '#!/bin/sh' "echo '$2'" > "$1"
    chmod +x "$1"
}

stub "$HOME/bin/node" v24.1.0
stub "$HOME/bin/go" 'go version go1.29.1 linux/amd64'
stub "$HOME/bin/php" 8.4.1
stub "$HOME/bin/python3" 'Python 3.14'
local -a defaults=( "${JOVIAL_DEV_ENV_DETECT_FUNCS[@]}" )
local -a original_path=( "${path[@]}" )
local prefix="${JOVIAL_AFFIXES[dev-env.prefix]}${JOVIAL_PALETTE_DARK[conj.]}using "
local node="${prefix}${JOVIAL_PALETTE_DARK[dev-env.node]}node v24.1.0"
local python="${prefix}${JOVIAL_PALETTE_DARK[dev-env.python]}Python"
local go="${prefix}${JOVIAL_PALETTE_DARK[dev-env.golang]}Golang 1.29.1"
local php="${prefix}${JOVIAL_PALETTE_DARK[dev-env.php]}php 8.4.1"

: > "$HOME/package.json"
probe 'HOME is excluded' 0 ''
cd "$HOME/project/sub directory"
probe 'no project' 0 ''
JOVIAL_DEV_ENV_DETECT_FUNCS=( @jov.prompt-php-version @jov.prompt-python-version )
probe 'no project with reordered subset' 0 ''
: > ../package.json
probe 'disabled marker' 0 ''
JOVIAL_DEV_ENV_DETECT_FUNCS=()
probe 'empty detector list' 0 ''

JOVIAL_DEV_ENV_DETECT_FUNCS=( "${defaults[@]}" )
path=()
local missing=" ${JOVIAL_PALETTE[normal]}[${JOVIAL_PALETTE[error]}need "
local end="${JOVIAL_PALETTE[normal]}]"
probe 'missing Node' 0 "${missing}Nodejs${end}"
: > requirements.txt
JOVIAL_DEV_ENV_DETECT_FUNCS=( @jov.prompt-python-version )
probe 'missing Python' 0 "${missing}Python${end}"
path=( "$HOME/bin" )
JOVIAL_DEV_ENV_DETECT_FUNCS=( "${defaults[@]}" )
probe 'detector order wins over marker proximity' 1 "$node"
JOVIAL_DEV_ENV_DETECT_FUNCS=( @jov.prompt-python-version @jov.prompt-node-version )
probe 'configured priority' 1 "$python 3.14"

path=( "${original_path[@]}" )
mkdir -p ../venv/bin venv/bin
stub ../venv/bin/python 'Python 3.12'
stub venv/bin/python 'Python 3.13'
export VIRTUAL_ENV="$PWD/venv"
probe 'nearest venv with spaces in its path' 1 "$python 3.13"
rm -r venv
probe 'ancestor venv beats requirements.txt' 1 "$python 3.12"
rm requirements.txt
probe 'active venv without requirements.txt' 1 "$python 3.12"
unset VIRTUAL_ENV
path=( "$HOME/bin" "${original_path[@]}" )
probe 'inactive venv' 1 "$node"

: > go.mod
: > composer.json
path=()
JOVIAL_DEV_ENV_DETECT_FUNCS=( @jov.prompt-php-version )
probe 'missing PHP' 0 "${missing}php${end}"
JOVIAL_DEV_ENV_DETECT_FUNCS=( @jov.prompt-golang-version @jov.prompt-php-version )
probe 'missing Go' 0 "${missing}Golang${end}"
path=( "$HOME/bin" "${original_path[@]}" )
probe 'Go version' 1 "$go"
stub "$HOME/bin/go" 'go version devel linux/amd64'
probe 'empty Go result falls through to PHP' 1 "$php"
rm go.mod composer.json ../package.json
probe 'deleted markers clear a cached result' 0 ''
check 'deleted markers release prompt width' 0 "${jovial_part_lengths[dev-env]}"

empty-detector() { cd /; return 1 }
custom-detector() { print -r -- "custom:${PWD:t}" }
JOVIAL_DEV_ENV_DETECT_FUNCS=( empty-detector @jov.prompt-node-version custom-detector )
probe 'custom detectors remain isolated without markers' 1 ' custom:sub directory'
JOVIAL_PROMPT_ORDER=( host path )
probe 'hidden segment' 0 ''
JOVIAL_PROMPT_ORDER=( path dev-env )
JOVIAL_PROMPT_PRIORITY=( path )
probe 'excluded from priority' 0 ''

(( !failed ))
