FROM debian:bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends \
        zsh python3 git ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*

ENV LANG=C.UTF-8
WORKDIR /repo

FROM base AS forks
COPY --from=oven/bun:1.4.2-slim /usr/local/bin/bun /usr/local/bin/
RUN apt-get update && apt-get install -y --no-install-recommends strace \
    && rm -rf /var/lib/apt/lists/*
USER nobody

FROM base AS installer
COPY --from=oven/bun:1.4.2-slim /usr/local/bin/bun /usr/local/bin/
# The installer runs offline. Pin the real managers in the image so the
# generated .zshrc can be exercised on first load and on cached startups.
ADD --checksum=sha256:0edad49405977437aa6533b7738317dfa7e7b2b25e8d40b106ba409301e35b76 https://codeload.github.com/zdharma-continuum/zinit/tar.gz/d7b10fcab51ea034aa7df5d241604b3e6bf46449 /tmp/zinit.tar.gz
ADD --checksum=sha256:9b0661db3e7466dd396de2a1591ff9b5981572417649254c9d656ac086b09251 https://codeload.github.com/ohmyzsh/ohmyzsh/tar.gz/c0140703a53eb0d22be44f7bac318d0baacc927c /tmp/omz.tar.gz
ADD --checksum=sha256:3d0261e1f00decf59b04555ef5696cb7008b924b92d8d82fd70914121c1eb7ae https://raw.githubusercontent.com/zsh-users/antigen/v2.2.3/bin/antigen.zsh /opt/antigen.zsh
RUN mkdir /opt/zinit /opt/omz \
    && tar -xzf /tmp/zinit.tar.gz --strip-components=1 -C /opt/zinit \
    && tar -xzf /tmp/omz.tar.gz --strip-components=1 -C /opt/omz \
    && chmod 644 /opt/antigen.zsh \
    && useradd --create-home --shell /usr/bin/zsh tester
USER tester

FROM base AS check
# go-task (https://taskfile.dev): the container runs the SAME Taskfile entry
# points as the local shell and CI, so all three stay isomorphic
RUN sh -c "$(curl -fsSL https://taskfile.dev/install.sh)" -- -d -b /usr/local/bin
