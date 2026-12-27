#!/usr/bin/env bash
set -euo pipefail
[[ $JOB_NAME == GradeFlow/GradeFlow-Demo-Faulty && $GIT_BRANCH == origin/demo/faulty ]]
[[ $(git rev-parse HEAD) == "$GIT_COMMIT" && $(cat RELEASE) == v2.0.1-demo-faulty ]]
cat RELEASE
