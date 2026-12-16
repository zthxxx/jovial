#!/usr/bin/env bash
# Usage: curl -fsSL https://raw.githubusercontent.com/zthxxx/jovial/master/installer.sh | bash
set -eu

# Older instructions used sudo -E bash -s "$USER". Never write root-owned
# dotfiles or run a login shell to discover the target user's home directory.
if [ "$#" -gt 1 ]; then
    echo 'Usage: bash installer.sh [user]' >&2
    exit 1
fi
target=${1:-${SUDO_USER:-$(id -un)}}
if [ "$target" != "$(id -un)" ]; then
    set -- sudo -H -u "$target" -- zsh
else
    set -- zsh
fi
if ! command -v "$1" >/dev/null || ! command -v zsh >/dev/null; then
    echo "Install Zsh 5.3+ and run the installer as $target." >&2
    exit 1
fi

"$@" -df <<'ZSH'
setopt err_exit pipe_fail
umask 077

rc=${ZDOTDIR:-$HOME}/.zshrc
repo=${JOVIAL_REPO:-https://github.com/zthxxx/jovial.git}
# Match the manager declarations in examples/zinit.zshrc and examples/antigen.zshrc.
zinit_line="zinit light-mode depth=1 multisrc='*.plugin.zsh' for zthxxx/jovial"
antigen_theme='antigen theme zthxxx/jovial'
antigen_bundle='antigen bundle zthxxx/jovial'
plain_line='source "$HOME/.config/jovial/jovial.zsh-theme"'
stage=

manual() {
    print -ru2 -- "[jovial] $1"
    exit 1
}

cleanup() {
    local result=$1
    [[ -z $stage ]] || rm -rf -- "$stage"
    if (( result )); then
        print -ru2 -- "Manual installation: review $rc and use only one of these methods.
  Zinit: after loading Zinit, add
    $zinit_line
  Antigen: replace any old theme and put these before antigen apply
    $antigen_theme
    $antigen_bundle
  Oh My Zsh: put jovial.zsh-theme in the custom themes directory and
    jovial.plugin.zsh in custom/plugins/jovial/. Set ZSH_THEME=\"jovial\"
    and add jovial to plugins before sourcing oh-my-zsh.sh.
  Plain Zsh: download jovial.zsh-theme to ~/.config/jovial/ and add
    $plain_line
https://github.com/zthxxx/jovial#install"
    fi
}

trap 'cleanup "$?"' EXIT

autoload -Uz is-at-least
is-at-least 5.3 || manual 'Jovial needs Zsh 5.3 or newer.'
[[ -d $rc:h && -w $rc:h && ! -L $rc ]] ||
    manual 'The configuration directory must be writable and .zshrc must not be a symlink.'

# Keep trailing newlines and indentation. Parse tokens, never source the user's
# shell startup code or evaluate substitutions from path assignments.
original=
integer has_rc=0
if [[ -e $rc ]]; then
    [[ -f $rc && -r $rc && -w $rc ]] || manual "Cannot safely edit $rc."
    zsh -dfn -- "$rc" || manual 'Fix the Zsh syntax errors first.'
    has_rc=1
    original=$(cat -- "$rc" && print -n .)
    original=${original%.}
fi
lines=("${(@f)original}")
omz_root=${ZSH:-$HOME/.oh-my-zsh}
custom=${ZSH_CUSTOM:-}
plain_file=$HOME/.config/jovial/jovial.zsh-theme
old_theme=
integer omz=0 zinit=0 antigen=0 apply=0 theme=0 bundle=0 plugin=0 plain=0
integer i=0 in_plugins=0 anchor=0 zinit_installed=0 unknown_source=0
typeset -a words

# A complete prefix rules out changing a line nested in an if, loop or function.
top_level() {
    (( i == 1 )) && return
    print -r -- "${(F)lines[1,i-1]}" | zsh -dfn 2>/dev/null ||
        manual "Line $i belongs to a compound command."
}

literal_path() {
    # Tildes only expand outside quotes. Single quotes also suppress variables.
    # Check the original token before removing quotes so these cases stay distinct.
    local value=$1
    local invalid="Use a literal absolute path or an unquoted ~/ path on line $i."
    case $value in
        \"*\") value=${value[2,-2]}; [[ $value != '~/'* ]] || manual "$invalid" ;;
        \'*\') value=${value[2,-2]}; [[ $value == /* ]] || manual "$invalid" ;;
    esac
    local literal='^(/|~/|[$](HOME|ZSH)/|[$][{](HOME|ZSH)[}]/)[[:alnum:]_.+ @/-]+$'
    [[ $value =~ $literal ]] || manual "$invalid"
    case $value in
        '~/'*)       value=$HOME/${value#*/} ;;
        '$HOME/'*|'${HOME}/'*) value=$HOME/${value#*/} ;;
        '$ZSH/'*|'${ZSH}/'*) value=$omz_root/${value#*/} ;;
    esac
    reply=${value%/}
}

# Zsh accepts EOF as the terminator of a here-document in a truncated prefix.
# Its body is data and can't be treated as standalone configuration lines.
heredoc='(^|[^<])<<([^<]|$)'
for (( i=1; i <= $#lines; i++ )); do
    # Zsh 5.3+ expansion flags (z), (Z:C:) and (Q) tokenize, drop comments and
    # remove quotes. https://zsh.sourceforge.io/Doc/Release/Expansion.html
    words=("${(@Z:C:)lines[i]}")
    [[ -n $words[1] ]] || continue
    [[ ! ${(j: :)words} =~ $heredoc ]] || manual "Review the here-document on line $i."
    [[ $words[1] != export ]] || shift words
    first=$words[1]
    second=${(Q)words[2]}
    for word in "${words[@]}"; do
        case $word in
            ZSH=*|ZSH_CUSTOM=*|ZSH_THEME=*)
                [[ $word == "$first" ]] || manual "Unsupported Oh My Zsh assignment on line $i." ;;
            ZSH+=*|ZSH_CUSTOM+=*|ZSH_THEME+=*)
                manual "Unsupported Oh My Zsh assignment on line $i." ;;
        esac
    done
    case $first in
        ZSH=*|ZSH_CUSTOM=*)
            top_level
            (( ! omz && $#words == 1 )) || manual "Ambiguous Oh My Zsh path on line $i."
            literal_path "${first#*=}"
            if [[ $first == ZSH=* ]]; then omz_root=$reply; else custom=$reply; fi
            ;;
        ZSH_THEME=*)
            top_level
            (( ! theme && ! omz && $#words == 1 )) || manual "Ambiguous ZSH_THEME on line $i."
            [[ ${(Q)first} != *['$`']* ]] || manual "Dynamic ZSH_THEME on line $i."
            theme=$i
            old_theme=$first
            ;;
        'plugins=('|'plugins+=(')
            top_level
            (( ! omz )) || manual "Plugins are set after loading Oh My Zsh on line $i."
            [[ $first != 'plugins=(' ]] || plugin=0
            in_plugins=1
            ;;
        source|.)
            case $second in
                */oh-my-zsh.sh)
                    top_level
                    (( ! omz && $#words == 2 )) || manual "Ambiguous Oh My Zsh loader on line $i."
                    literal_path "$words[2]"
                    omz_root=$reply:h
                    omz=$i
                    ;;
                */zinit.zsh|*/antigen.zsh)
                    top_level
                    (( $#words == 2 )) || manual "Ambiguous loader on line $i."
                    if [[ $second == */zinit.zsh ]]; then zinit=$i; else antigen=$i; fi
                    ;;
                */jovial.zsh-theme)
                    top_level
                    (( ! plain && $#words == 2 )) || manual "Multiple theme sources on line $i."
                    literal_path "$words[2]"
                    [[ $reply == $HOME/.config/jovial(|/jovial).zsh-theme ]] ||
                        manual "Existing custom Jovial source on line $i."
                    plain=$i
                    plain_file=$reply
                    ;;
                *) unknown_source=$i ;;
            esac
            ;;
        zinit)
            (( zinit )) || top_level
            zinit=$i
            for word in "${words[@]}"; do
                [[ ${(Q)word} == zthxxx/jovial ]] || continue
                top_level
                [[ $second == (light|load|light-mode) && $word == "$words[-1]" ]] ||
                    manual "Check the existing Zinit command on line $i."
                zinit_installed=1
            done
            ;;
        antigen)
            (( ! apply )) || manual "Antigen commands after antigen apply on line $i."
            antigen=$i
            case $second in
                apply)
                    top_level
                    (( $#words == 2 )) || manual "Ambiguous antigen apply on line $i."
                    apply=$i
                    ;;
                theme)
                    top_level
                    pattern='^([[:space:]]*antigen[[:space:]]+theme[[:space:]]+)[^[:space:]]+([[:space:]]*(#.*)?)$'
                    (( ! theme && $#words == 3 )) && [[ $lines[i] =~ $pattern && ${(Q)words[3]} != *['$`']* ]] ||
                        manual "Ambiguous Antigen theme on line $i."
                    theme=$i
                    new_theme="${match[1]}zthxxx/jovial${match[2]}"
                    ;;
                bundle)
                    if [[ ${(Q)words[3]} == zthxxx/jovial ]]; then
                        top_level
                        (( $#words == 3 )) || manual "Check the existing Antigen bundle on line $i."
                        bundle=$i
                    fi
                    ;;
            esac
            ;;
        PROMPT=*|PS1=*|RPROMPT=*|RPS1=*|prompt|zplug|zgen*|znap|antidote|zimfw|return|exit|exec)
            manual "Another prompt, loader or startup control on line $i."
            ;;
        *)
            case ${(j: :)words} in
                *'source '*|*' . '*|*'antigen apply'*|*ZSH_THEME=*|*jovial.zsh-theme*|*zthxxx/jovial*)
                    manual "Unsupported loader syntax on line $i." ;;
            esac
            ;;
    esac
    if (( in_plugins )); then
        for word in "${words[@]}"; do
            [[ ${(Q)word} != jovial ]] || plugin=$i
            if [[ $word == ')' ]]; then in_plugins=0; break; fi
        done
    fi
    case ${(j: :)words} in
        *starship*|*powerlevel*|*p10k.zsh*|*oh-my-posh*|*prezto*|*sheldon*|*.zsh-theme*)
            (( i == theme || i == plain )) || manual "Another prompt or manager on line $i."
            ;;
    esac
done

(( !!omz + !!zinit + !!antigen + !!plain <= 1 )) ||
    manual 'Multiple Zsh loaders detected. Choose the one that owns your prompt.'
if (( ! omz )) && [[ -n $old_theme ]]; then
    manual "Found a theme setting without a recognized loader on line $theme."
fi

typeset -a files destinations additions
if (( omz )); then
    method='Oh My Zsh'
    custom=${custom:-$omz_root/custom}
    [[ $custom == /* ]] || manual 'Use an absolute ZSH_CUSTOM directory.'
    # OMZ checks the custom root before custom/themes:
    # https://github.com/ohmyzsh/ohmyzsh/blob/c0140703a53eb0d22be44f7bac318d0baacc927c/oh-my-zsh.sh#L334-L340
    [[ ! -e $custom/jovial.zsh-theme && ! -L $custom/jovial.zsh-theme ]] ||
        manual "Move or update $custom/jovial.zsh-theme first. It overrides custom/themes/jovial.zsh-theme."
    files=(jovial.zsh-theme jovial.plugin.zsh)
    destinations=("$custom/themes/jovial.zsh-theme" "$custom/plugins/jovial/jovial.plugin.zsh")
    if (( theme )); then
        lines[theme]=${lines[theme]/"$old_theme"/'ZSH_THEME="jovial"'}
    else
        additions+=('ZSH_THEME="jovial"')
    fi
    (( plugin )) || additions+=('plugins+=(jovial)')
    anchor=$omz
elif (( antigen )); then
    method=Antigen
    (( apply )) || manual 'Antigen needs a standalone antigen apply after its bundles.'
    if (( theme )); then
        lines[theme]=$new_theme
    else
        additions+=("$antigen_theme")
    fi
    (( bundle )) || additions+=("$antigen_bundle")
    anchor=$apply
elif (( zinit )); then
    method=Zinit
    (( zinit_installed )) || additions+=("$zinit_line")
else
    method='plain Zsh'
    (( ! unknown_source || plain )) || manual "Check the unrecognized source on line $unknown_source."
    files=(jovial.zsh-theme)
    destinations=("$plain_file")
    (( plain )) || additions+=("$plain_line")
fi

if (( $#additions && anchor )); then
    lines[anchor]="${(F)additions}"$'\n'"${lines[anchor]}"
fi
updated=${(F)lines}
if (( $#additions && ! anchor )); then
    [[ -z $updated || $updated == *$'\n' ]] || updated+=$'\n'
    updated+="${(F)additions}"$'\n'
fi

# Stage and syntax-check both the configuration and downloads before publishing.
# The temporary .zshrc lives next to its destination so rename is atomic.
stage=$(mktemp -d "$rc:h/.jovial.XXXXXXXX")
if [[ $updated != "$original" ]]; then
    (( ! has_rc )) || cp -p -- "$rc" "$stage/zshrc"
    print -rn -- "$updated" >| "$stage/zshrc"
    zsh -dfn -- "$stage/zshrc" || manual 'The proposed configuration failed the Zsh syntax check.'
fi
if (( $#files )); then
    (( $+commands[git] )) || manual 'Install Git first.'
    for dest in "${destinations[@]}"; do
        [[ ! -L $dest && ( ! -e $dest || -f $dest ) ]] || manual "Cannot replace $dest."
    done
    git clone -q --depth=1 --branch master --no-checkout --filter=blob:none -- "$repo" "$stage/repo" ||
        manual 'Could not download Jovial. Check Git connectivity.'
    for file in "${files[@]}"; do
        git -C "$stage/repo" show "HEAD:$file" > "$stage/$file"
        [[ -s $stage/$file ]] || manual "Missing $file in the repository."
        zsh -dfn -- "$stage/$file" || manual "Invalid $file in the repository."
    done
    mkdir -p -- "${destinations[@]:h}"
    for dest in "${destinations[@]}"; do
        [[ -w $dest:h ]] || manual "Cannot write to $dest:h."
    done
fi
if (( has_rc )); then
    [[ -f $rc && ! -L $rc ]] || manual "$rc moved during installation."
    print -rn -- "$original" | cmp -s - "$rc" || manual "$rc changed during installation."
    if [[ -e $stage/zshrc ]]; then
        backup=$(mktemp "$rc.jovial.bak.XXXXXXXX")
        cp -p -- "$rc" "$backup"
        print -r -- "[jovial] Backup saved to $backup"
    fi
elif [[ -e $rc || -L $rc ]]; then
    manual "$rc was created during installation."
fi
for (( i=1; i <= $#files; i++ )); do
    cmp -s "$stage/$files[i]" "$destinations[i]" && continue
    mv -f -- "$stage/$files[i]" "$destinations[i]"
done
if [[ -e $stage/zshrc ]]; then
    mv -f -- "$stage/zshrc" "$rc"
fi
print -r -- "[jovial] Configured $method in $rc. Start a new Zsh session to load Jovial."
ZSH
