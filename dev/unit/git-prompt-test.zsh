#!/usr/bin/env zsh

setopt ERR_EXIT
local theme=${1:-${0:A:h}/../../jovial.zsh-theme}
theme=${theme:A}
local current=$PWD sandbox
sandbox=$(mktemp -d)
trap 'cd -- "$current"; rm -rf -- "$sandbox"' EXIT
unset GIT_DIR GIT_WORK_TREE GIT_COMMON_DIR GIT_INDEX_FILE DISABLE_UNTRACKED_FILES_DIRTY
export HOME=${sandbox:A} XDG_CONFIG_HOME=${sandbox:A}/.config GIT_CONFIG_NOSYSTEM=1
export GIT_AUTHOR_NAME=Test GIT_AUTHOR_EMAIL=test@example.org
export GIT_COMMITTER_NAME=Test GIT_COMMITTER_EMAIL=test@example.org
export JOVIAL_THEME_MODE=dark JOVIAL_THEME_DETECT_TIMEOUT=0
cd "$HOME"
git init -q repo
cd repo
git symbolic-ref HEAD refs/heads/feature/topic
print -r -- initial > tracked
git add tracked
git commit -qm initial
git worktree add -q -b linked "$HOME/linked tree"
mkdir "$HOME/plain"
source "$theme"
JOVIAL_DEV_ENV_DETECT_FUNCS=()

local -i failed=0
check() {
    if [[ $2 == "$3" ]]; then
        print -r -- "[PASS] $1"
    else
        print -ru2 -- "[FAIL] $1: expected <$2> got <$3>"
        (( ++failed ))
    fi
}

probe() {
    @jov.prompt-prepare || exit 1
    @jov.first-paint-window $(( EPOCHREALTIME + 2 )) || :
    local state=${3:-clean} color=success
    [[ $state != dirty ]] || color=error
    local expected="${JOVIAL_AFFIXES[git-info.prefix]}${JOVIAL_PALETTE[git]}$2${JOVIAL_AFFIXES[git-info.suffix]}"
    expected+="${JOVIAL_PALETTE[$color]}${JOVIAL_SYMBOL[git.$state]}"
    check "$1" "$expected" "${jovial_parts[git-info]}"
}

probe 'attached branch' feature/topic
print -r -- changed > tracked
probe 'unstaged change with leading porcelain space' feature/topic dirty
git checkout -q -- tracked
probe 'clean after restore' feature/topic
: > untracked
probe 'untracked file' feature/topic dirty
DISABLE_UNTRACKED_FILES_DIRTY=true probe 'ignore untracked files' feature/topic
rm untracked

cd "$HOME/linked tree"
probe 'absolute worktree gitfile' linked
local worktree_dir
worktree_dir=$(git rev-parse --absolute-git-dir)
print -r -- "gitdir: ../repo/.git/worktrees/${worktree_dir:t}" > .git
mkdir subdir
cd subdir
probe 'relative gitfile from a nested directory' linked
mkdir "$worktree_dir/rebase-merge"
: > "$worktree_dir/rebase-merge/interactive"
print 2 > "$worktree_dir/rebase-merge/msgnum"
print 5 > "$worktree_dir/rebase-merge/end"
probe 'worktree rebase progress' 'linked|REBASE-i 2/5'
rm -r "$worktree_dir/rebase-merge"

cd "$HOME/repo"
: > "$HOME/linked tree/untracked"
GIT_DIR="$worktree_dir" GIT_WORK_TREE="$HOME/linked tree" probe 'explicit GIT_DIR' linked dirty
cd "$HOME/plain"
GIT_DIR="$worktree_dir" GIT_WORK_TREE="$HOME/linked tree" probe 'GIT_DIR from outside the checkout' linked dirty
check 'async arrow with explicit GIT_DIR' "${JOVIAL_PALETTE[typing]}${JOVIAL_SYMBOL[arrow.git-dirty]}" "${jovial_parts[typing]}"
cd "$HOME/repo"
git checkout -q --detach HEAD
local short
short=$(git rev-parse --short HEAD)
probe 'detached short ID' "$short"
git tag v1.0
probe 'detached exact tag' v1.0

if git init -q --ref-format=reftable "$HOME/reftable" 2>/dev/null; then
    cd "$HOME/reftable"
    git symbolic-ref HEAD refs/heads/table
    probe 'reftable branch' table
else
    print -r -- '[SKIP] Git lacks reftable support'
fi

# A subshell inherits the pty descriptors. Its chpwd must leave the parent
# worker alive, while a real directory change must discard the cached result.
cd "$HOME/plain"
check 'cd clears Git state' '' "${jovial_parts[git-info]}"
slow-detector() {
    zselect -t 20 || :
    print -r -- 'custom'
}
JOVIAL_DEV_ENV_DETECT_FUNCS=( slow-detector )
@jov.prompt-prepare || exit 1
(cd /)
@jov.first-paint-window $(( EPOCHREALTIME + 2 )) || :
check 'subshell cd preserves parent worker' ' custom' "${jovial_parts[dev-env]}"
@jov.prompt-prepare || exit 1
check 'next worker is pending' 1 "${#jovial_async_jobs}"
cd "$HOME/repo"
check 'cd cancels stale worker' 0 "${#jovial_async_jobs}"
check 'cd clears cached detector' '' "${jovial_parts[dev-env]}"
@jov.prompt-prepare || exit 1
cd "$HOME/plain"
check 'cd drops Git and detector jobs' 0 "${#jovial_async_jobs}"
check 'cd releases descriptor mappings' 0 "${#jovial_async_fds}"
check 'cd releases callbacks' 0 "${#jovial_async_callbacks}"

(( !failed ))
