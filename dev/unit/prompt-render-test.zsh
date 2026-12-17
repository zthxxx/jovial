#!/usr/bin/env zsh

# Exercise repeated ZLE-style expansion in one shell, without a new precmd.
local theme=${1:-${0:A:h}/../../jovial.zsh-theme}
theme=${theme:A}
local output
output=$(mktemp) || exit 1
trap 'rm -f -- "$output"' EXIT
cd / || exit 1
export TERM=xterm-256color JOVIAL_THEME_MODE=dark
unset VIRTUAL_ENV CONDA_DEFAULT_ENV
source "$theme" || exit 1

fail() {
    print -ru2 -- "[FAIL] $1"
    exit 1
}

# The previous POSIX matcher defines which complete CSI sequences to strip.
reference_length() {
    local str="${(%)1}" plain='' pattern=$'\e''\[[0-9;]*[a-zA-Z]'
    local MBEGIN MEND MATCH
    while [[ $str =~ $pattern ]]; do
        plain+=${str[1,MBEGIN-1]}
        str=${str[MEND+1,-1]}
    done
    plain+=$str
    REPLY=${#plain}
}

compare_length() {
    local -i computed=-1
    reference_length "$1"
    @jov.unstyle-len "$1" computed
    (( computed == REPLY )) || fail "expected $REPLY characters in ${(qqq)1}, got $computed"
}

unsetopt extended_glob
for sample in '' 'plain text' '╭─ ~/Project' '%B%F{86}foo%f%b' \
              $'\e[m\e[;H\e[1;2;3;A' $'\e[31m╭─\e[0m\e[2K foo\e[23G' \
              $'\e[?25l\e[38:5:1m\e[9;' $'\e[12\e[K\e]0;title\a'; do
    compare_length "$sample"
done
[[ ! -o extended_glob ]] || fail 'extended_glob escaped the length helper'

# Keep the time and identity deterministic, even on a slow CI runner.
JOVIAL_AFFIXES[hostname]=examplehost
JOVIAL_AFFIXES[username]=alice
JOVIAL_AFFIXES[current-dir]='~/Projects/very-long-path'
JOVIAL_AFFIXES[current-time.dynamic]='CLOCK'
JOVIAL_AFFIXES[probe.dynamic]='${JOVIAL_PALETTE[normal]}'
for JOVIAL_THEME_MODE in dark light; do
    @jov.apply-theme-mode
    @jov.init-affix
    [[ ${JOVIAL_AFFIXES[probe.dynamic]} == '${JOVIAL_PALETTE[normal]}' ]] || fail 'dynamic affix expanded early'
    for sample in "${(@v)JOVIAL_AFFIXES}"; do compare_length "$sample"; done
done
print -r -- '[PASS] CSI stripping agrees with the POSIX reference for both palettes'

COLUMNS=100 LINES=10
@jov.prompt-prepare
REPLY=untouched MATCH=untouched
match=(one two)
for COLUMNS in 100 15 4 100; do
    for attempt in 1 2; do
        print -P -- "$PROMPT" > "$output"
        rendered=$(<"$output")
        @jovial-prompt > "$output"
        raw=$(<"$output")
        [[ $rendered == "${(%)raw}" ]] || fail "print -P disagrees with @jovial-prompt at $COLUMNS columns"
        [[ $rendered == *$'\n'*'╰─'* ]] || fail "lost second prompt line at $COLUMNS columns"
        case $COLUMNS in
            100) [[ $rendered == *examplehost*alice*'~/Projects/very-long-path'*CLOCK* ]] || fail 'wide prompt' ;;
            15) [[ $rendered == *'…'*'-path'* && $rendered != *examplehost* && $rendered != *CLOCK* ]] || fail 'truncated prompt' ;;
            4) [[ $rendered != *-path* && $rendered != *CLOCK* ]] || fail 'minimum prompt' ;;
        esac
    done
done
JOVIAL_AFFIXES[current-time.dynamic]='NEW'
false | true | false
print -r -- "$? $pipestatus|${(%%)PROMPT}|$? $pipestatus" > "$output"
expanded=$(<"$output")
[[ $expanded == '1 1 0 1|'*NEW*'|1 1 0 1' ]] || fail 'live clock or saved exit status'
[[ $REPLY == untouched && $MATCH == untouched && $match == 'one two' ]] || fail 'render changed caller variables'
print -r -- '[PASS] repeated prompt expansion reflows and preserves status and caller variables'
