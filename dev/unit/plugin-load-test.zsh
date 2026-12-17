#!/usr/bin/env zsh

setopt ERR_EXIT
plugin=${0:A:h:h:h}/jovial.plugin.zsh
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT

# The helper may be installed on the machine running the test.
debian=/usr/share/source-highlight/src-hilite-lesspipe.sh
[[ -x $debian ]] || debian=''
mkdir "$scratch/bin with spaces"
helper="$scratch/bin with spaces/src-hilite-lesspipe.sh"
for name in "$helper" "$scratch/dpkg" "$scratch/grep"; do
    print -rl -- '#!/bin/sh' 'echo "$0" >> "$trace"' > "$name"
    chmod +x "$name"
done
export trace="$scratch/calls"

check_load() {
    local name=$1 expected=$2
    shift 2
    local -a path=( "$@" )
    local LESSPIPE='' LESSOPEN='existing filter' LESS='existing flags'
    : > "$trace"

    # A command substitution can fork even when it runs only shell builtins.
    TRAPDEBUG() {
        if (( ZSH_SUBSHELL )); then
            print -r -- "$ZSH_DEBUG_CMD" >> "$trace"
        fi
    }
    source "$plugin"
    unfunction TRAPDEBUG

    if [[ -s $trace ]]; then
        print -ru2 -- "[FAIL] $name started a subprocess: $(<"$trace")"
        return 1
    fi
    [[ $LESSPIPE == "$expected" ]]
    if [[ -n $expected ]]; then
        [[ $LESSOPEN == "| ${(q)expected} %s" && $LESS == ' -R -X -F ' ]]
    else
        [[ $LESSOPEN == 'existing filter' && $LESS == 'existing flags' ]]
    fi
    [[ ${aliases[py]} == python && -n ${functions[gfco]} ]]
    print -r -- "[PASS] plugin: $name"
}

check_load 'empty PATH' "$debian" "$scratch/empty"
check_load 'dpkg on PATH' "$debian" "$scratch"
check_load 'PATH takes precedence' "$helper" "$scratch" "$helper:h"
unsetopt HASH_CMDS HASH_LIST_ALL
check_load 'PATH with command hashing disabled' "$helper" "$helper:h"
