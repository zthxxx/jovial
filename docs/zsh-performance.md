# Zsh performance principles

Keep typing responsive even when Git or a runtime is slow. Before adding work
to [the theme](../jovial.zsh-theme), identify which part of the prompt needs
the result and how often that result can change.

## Keep the common paths in the current shell

| When | Work that belongs here |
| --- | --- |
| Plugin load | Check for optional helpers with builtins. Stop at the first executable. |
| Directory change | Find repository metadata, discard stale results and detach the old directory’s callbacks. |
| Before a new prompt (`precmd`) | Check which data is needed, gather cheap facts and start necessary background work. |
| Prompt expansion and redraw | Lay out prepared values using the current width and clock. Start no processes. |

Zsh can fork for `$(helper)` even when the helper uses only builtins. For
internal helpers, declare `local REPLY` in the caller and read it after a
direct call, or write to a known destination with `printf -v`. Keep custom
detectors isolated so their changes to shell state stay local to the worker.

ZLE can expand `PROMPT` again on resize without running `precmd`. Keep
layout in `@jov.render-prompt`. Its [Zsh math function](https://zsh.sourceforge.io/Doc/Release/Shell-Builtin-Commands.html#index-functions)
lets each expansion recompute the layout in the current shell.

Use `${dir:h}` for parent paths, `*.dynamic` for suffix checks and a single
glob substitution for repeated CSI escapes. Scope option changes with
`setopt local_options`. [Zsh 5.9’s regex implementation](https://github.com/zsh-users/zsh/blob/zsh-5.9/Src/Modules/regex.c#L77)
compiles the expression on every match.

## Skip work that cannot affect the prompt

- **Check every consumer.** Hiding `git-info` still leaves a reason to check
  status if clean and dirty arrows differ. Hiding runtime versions can still
  leave active environment names on the second line.
- **Share project discovery.** Check enabled markers in one directory walk.
  Use detector order to choose the version. A nearer marker for another tool
  must not silently change that priority. Skip the version worker when no
  candidate remains. A custom detector without declared markers stays eligible.
- **Cache only what you can invalidate.** Reuse marker paths while directory
  timestamps and configuration remain valid. Recheck when timestamps are
  ambiguous. A runtime switch, virtual environment activation or Git edit
  can happen without a directory change.

## Keep background work small and bounded

Read ordinary branch names from `HEAD`. Let Git resolve detached heads and
reftable refs. When dirty state matters, run Git directly in a pipe. One
byte of porcelain output answers the question, even if that byte is a space.
Keep [optional index locks disabled](https://git-scm.com/docs/git-status#_background_refresh)
so the background check does not compete with a foreground checkout.

Share one first-prompt deadline across background color detection, Git and
runtime probes. Reuse pending work for the same request. Let late results
refresh the prompt through ZLE without interrupting input. Release descriptors
and callbacks on completion or cancellation. A subshell must leave its
parent’s jobs alone.

The [playground shell](../site/image/zshenv) uses the builtin color query
because xterm.js replies locally. Preserve the default early query for
remote terminals so the round trip can overlap the rest of `.zshrc`.

## Verify a change

1. Run `task test`. Cover both the path that needs the result and the path
   that should skip it. Check narrow and wide redraws, both palettes and
   input typed while work is pending. Verify new Zsh features on the
   [minimum supported version](../README.md#install).
2. Run `task e2e:forks` in Docker. Compare each phase with the
   [executable fork budgets](../dev/e2e/forks.ts). Add a scenario for a new
   probe and assert its visible output too. Counting external commands alone
   misses subshells.
3. Compare `task bench` before and after under the same conditions. For a
   specific project, run `zsh -f /path/to/jovial/dev/benchmark.zsh` there.
   Report median and p95 separately for new prompts and redraws. The
   [benchmark](../dev/benchmark.zsh) waits for probes outside the timer.
   Measure [browser startup and first-key echo](../site/PERFORMANCE.md)
   separately when changing the playground shell.
