#!/usr/bin/env zsh
# Run from the directory to measure with zsh -f /path/to/dev/benchmark.zsh.
zmodload zsh/datetime
COLUMNS=120 LINES=30
JOVIAL_THEME_MODE=dark
source "${0:A:h:h}/jovial.zsh-theme" || exit 1

report() {
    local label=$1
    shift
    local -a samples=( ${(on)@} )
    printf '%s (100 samples, 120 columns): median %.3f ms, p95 %.3f ms\n' \
        "$label" "$(( (samples[50] + samples[51]) / 2 ))" "$samples[95]"
}

local -a prompts=() redraws=()
local -F start foreground
local -i i
for i in {0..100}; do
    start=$EPOCHREALTIME
    @jov.prompt-prepare
    print -P -- "$PROMPT"
    foreground=$(( (EPOCHREALTIME - start) * 1000 ))

    # Drain probes outside the timer so pending work cannot mask a new check.
    @jov.first-paint-window $(( EPOCHREALTIME + 10 ))
    if (( ${#jovial_async_jobs} )); then
        print -ru2 -- 'A background probe did not finish within 10 seconds.'
        exit 1
    fi
    (( i == 0 )) && continue
    prompts+=("$foreground")

    # A ZLE reset-prompt expands the prompt without another precmd.
    start=$EPOCHREALTIME
    print -P -- "$PROMPT"
    redraws+=("$(( (EPOCHREALTIME - start) * 1000 ))")
done >/dev/null
report 'New prompt' "${prompts[@]}"
report 'Redraw' "${redraws[@]}"
