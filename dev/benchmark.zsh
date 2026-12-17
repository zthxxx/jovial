#!/usr/bin/env zsh
# Run from the directory to measure with zsh -f /path/to/dev/benchmark.zsh.
# Include dispatch in each measurement, and drain background probes between
# samples so pending work from an earlier prompt cannot mask a new check.
zmodload zsh/datetime
COLUMNS=120 LINES=30
JOVIAL_THEME_MODE=dark
source "${0:A:h:h}/jovial.zsh-theme" || exit 1

local -a samples=()
local -F start foreground
local -i i
for i in {0..100}; do
    start=$EPOCHREALTIME
    @jov.prompt-prepare
    print -P -- "$PROMPT" >/dev/null
    foreground=$(( (EPOCHREALTIME - start) * 1000 ))
    @jov.first-paint-window $(( EPOCHREALTIME + 10 ))
    if (( ${#jovial_async_jobs} )); then
        print -ru2 -- 'A background probe did not finish within 10 seconds.'
        exit 1
    fi
    (( i == 0 )) || samples+=("$foreground")
done
samples=( ${(on)samples} )
printf 'Foreground prompt (100 samples, 120 columns): median %.3f ms, p95 %.3f ms\n' \
    "$(( (samples[50] + samples[51]) / 2 ))" "$samples[95]"
