#!/usr/bin/env bash
# Démonstration avec interruption réelle du Service, exclusivement dans Lab-DevOps2.
set -euo pipefail
cd "$(dirname "$0")/../.."
export PATH="$HOME/.local/bin:/usr/local/bin:/usr/bin:/bin"
[[ ${WSL_DISTRO_NAME:-} == Lab-DevOps2 && $(docker context show) == default ]]
ns=gradeflow-university
k() { kubectl --context minikube --request-timeout=10s -n "$ns" "$@"; }
stamp() { printf '%s %s\n' "$(date -u +%FT%T.%3NZ)" "$*"; }
agent=gradeflow-agent
watch=gradeflow-nagios-restore
log=/var/log/nagios4/gradeflow/notifications.log
check=/usr/local/lib/gradeflow-nagios/check_gradeflow.py
restore() {
    stamp "Restauration de deux réplicas"
    for i in {1..6}; do
        if [[ $(k get deployment gradeflow -o jsonpath='{.spec.replicas}') == 2 ]] ||
            k scale deployment/gradeflow --replicas=2 --current-replicas=0; then break; fi
        sleep 3
    done
    kubectl --context minikube -n "$ns" rollout status deployment/gradeflow --timeout=90s || return 1
    [[ $(k get deployment gradeflow -o jsonpath='{.status.readyReplicas}') == 2 ]] || return 1
    stamp "Deux réplicas prêts"
    if [[ $(docker inspect -f '{{.State.Running}}' "$agent") != true ]]; then
        docker start "$agent" || return 1
    fi
    stamp "Agent démarré"
}
idle() {
    docker exec gradeflow-jenkins sh -ec '
        cd /var/jenkins_home
        grep -q "<numExecutors>0</numExecutors>" config.xml
        test "$(ls nodes)" = gradeflow-amd64
        if test -f queue.xml && grep -q "GradeFlow" queue.xml; then exit 1; fi
        cd jobs/GradeFlow/jobs/GradeFlow-CI-CD/builds
        for dir in [0-9]*; do
            test ! -f "$dir/program.dat"
            grep -qE "^  <result>(SUCCESS|FAILURE|ABORTED|UNSTABLE|NOT_BUILT)</result>" "$dir/build.xml"
        done
        echo "Jenkins sans build actif, dernier build $(ls -d [0-9]* | sort -n | tail -1)"
    '
}
if [[ ${1:-} == --restore ]]; then
    restore
    exit
fi
[[ ${1:-} == --incident || ${1:-} == --preflight ]]
[[ $(kubectl config current-context) == minikube ]]
exec 9>"${XDG_RUNTIME_DIR:?}/gradeflow-nagios.lock"
flock -n 9
systemctl is-active --quiet nagios4
[[ $(docker inspect -f '{{.State.Running}} {{.HostConfig.AutoRemove}}' "$agent") == 'true false' ]]
autoscalers=$(k get hpa -o name)
[[ -z $autoscalers ]]
[[ $(k get svc gradeflow -o jsonpath='{.spec.ports[0].nodePort}') == 30050 ]]
k rollout status deployment/gradeflow --timeout=15s
read -r desired ready rv < <(k get deployment gradeflow -o jsonpath='{.spec.replicas} {.status.readyReplicas} {.metadata.resourceVersion}{"\n"}')
[[ $desired == 2 && $ready == 2 && -n $rv ]]
for mode in interface api calcul readiness latence; do "$check" "$mode"; done
stamp "Service disponible"
idle
start=$(wc -l < "$log")
if [[ $1 == --preflight ]]; then exit 0; fi
events() { tail -n "+$((start+1))" "$log"; }
wait_for() {
    local end=$((SECONDS+90))
    until events | awk -v kind="$1" -v state="$2" '
        $2==kind && $3=="gradeflow-university" && $5==state {seen[$4]=1}
        END {exit !(seen["API"] && seen["Calcul"] && seen["Interface"] && seen["Latence"] && seen["Readiness"])}'
    do
        (( SECONDS < end )) || return 1
        sleep 1
    done
    stamp "Cinq notifications $1 $2"
}
# Le minuteur utilisateur survit à une interruption brutale du shell de test.
systemd-run --user --unit="$watch" --on-active=150s --timer-property=AccuracySec=1s \
    --setenv=WSL_DISTRO_NAME=Lab-DevOps2 --working-directory="$PWD" \
    "$PWD/infrastructure/nagios/incident.sh" --restore
cleanup() {
    trap - EXIT INT TERM HUP
    if restore; then systemctl --user stop "$watch.timer"; else return 1; fi
}
trap cleanup EXIT
trap 'exit 130' INT TERM HUP
systemctl --user is-active --quiet "$watch.timer"
docker stop -t 15 "$agent"
[[ $(docker inspect -f '{{.State.Running}}' "$agent") == false ]]
idle
stamp "Agent exclusif arrêté, début de la réduction"
k scale deployment/gradeflow --replicas=0 --current-replicas=2 --resource-version="$rv"
stamp "Réplicas demandés à zéro"
for i in {1..15}; do
    if ! curl -fsS --max-time 2 http://127.0.0.1:30050/health/ready -o /dev/null 2>/dev/null; then
        stamp "Service indisponible"
        break
    fi
    sleep 1
done
if "$check" readiness; then exit 1; else [[ $? == 2 ]]; fi
k get deployment,service,endpointslice
wait_for PROBLEM CRITICAL
events
# Conserver au plus un cycle de rafraîchissement du CGI pour la capture.
if [[ -n ${NAGIOS_CAPTURE:-} ]]; then timeout -k 2 17 "$NAGIOS_CAPTURE" || stamp "Capture indisponible"; fi
cleanup
"$check" calcul
wait_for RECOVERY OK
events
stamp "Démonstration terminée"
