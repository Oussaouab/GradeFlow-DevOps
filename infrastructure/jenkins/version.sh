#!/usr/bin/env bash
# Seul le commit qui change RELEASE produit une version stable.
set -euo pipefail
[[ $(git rev-parse HEAD) == "$GIT_COMMIT" && $BUILD_NUMBER =~ ^[1-9][0-9]*$ ]]
if [[ $(git log -1 --format=%H -- RELEASE) == "$GIT_COMMIT" ]]; then
    version=$(cat RELEASE)
    [[ $version =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ && $GIT_BRANCH == origin/main ]]
    echo "$version"
else
    printf 'ci-%s-b%s\n' "${GIT_COMMIT:0:12}" "$BUILD_NUMBER"
fi
