#!/usr/bin/env bash
# Fenêtre de livraison défectueuse bornée avec reprise automatique de secours.
set -euo pipefail
cd "$(dirname "$0")"
export PATH="$HOME/.local/bin:/usr/local/bin:/usr/bin:/bin"
[[ $(kubectl config current-context) == minikube && $(docker context show) == default ]]
gate="$HOME/.local/share/gradeflow-jenkins/agent/demo-window"
unit=gradeflow-demo-rescue
case ${1:-} in
    arm)
        stable=${2:?Référence V2 requise}
        commit=${3:?Commit de démonstration requis}
        [[ $commit =~ ^[0-9a-f]{40}$ && $stable =~ ^172\.17\.0\.1:5443/gradeflow@sha256:[0-9a-f]{64}$ ]]
        [[ $(kubectl -n gradeflow-university get deploy gradeflow -o jsonpath='{.spec.template.spec.containers[0].image}') == "$stable" ]]
        [[ ! -e "$gate" ]]
        kubectl -n gradeflow-university rollout status deployment/gradeflow --timeout=15s
        curl -fsS http://127.0.0.1:30050/api/v1/version | python3 -c 'import json,sys
if json.load(sys.stdin)["version"]!="v2.0.0": sys.exit(1)'
        systemd-run --user --unit="$unit" --on-active=13min --timer-property=AccuracySec=1s \
            --property=Restart=on-failure --property=RestartSec=30s \
            "$PWD/window.sh" restore "$stable"
        systemctl --user is-active --quiet "$unit.timer"
        umask 077
        printf '%s %s %s\n' "$commit" "$stable" "$(( $(date +%s) + 600 ))" > "$gate"
        ;;
    restore)
        ./rollback.sh "${2:?Référence V2 requise}"
        if docker exec gradeflow-jenkins grep -q '<disabled>true</disabled>' /var/jenkins_home/jobs/GradeFlow/jobs/GradeFlow-CI-CD/config.xml; then
            ./job.sh resume
        fi
        ;;
    *) exit 2 ;;
esac
