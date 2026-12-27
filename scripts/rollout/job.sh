#!/usr/bin/env bash
# Pilotage contrôlé du job Jenkins manuel de simulation de panne.
set -euo pipefail
cd "$(dirname "$0")"
[[ $(docker context show) == default ]]
c=gradeflow-jenkins
[[ $(docker inspect "$c" --format '{{range .Mounts}}{{if eq .Destination "/var/jenkins_home"}}{{.Name}}{{end}}{{end}}') == gradeflow-jenkins-data ]]
case ${1:-} in
    prepare|resume) ;;
    run) test -s "$HOME/.local/share/gradeflow-jenkins/agent/demo-window" ;;
    *) exit 2 ;;
esac
docker exec "$c" sh -ec '
    cd /var/jenkins_home/jobs/GradeFlow/jobs
    for f in GradeFlow-*/builds/[0-9]*; do
        test ! -f "$f/program.dat"
        grep -q "^  <result>" "$f/build.xml"
    done
    test ! -e /run/gradeflow/demo-action
    test ! -e /var/jenkins_home/init.groovy.d/gradeflow-demo.groovy'
target=/var/jenkins_home/init.groovy.d/gradeflow-demo.groovy
trap 'docker exec "$c" rm -f "$target" /run/gradeflow/demo-action' EXIT
docker exec -i "$c" sh -c 'cat > "$1"' sh "$target" < demo-job.groovy
echo "$1" | docker exec -i "$c" sh -c 'cat > /run/gradeflow/demo-action'
since=$(date -u +%FT%TZ)
docker restart -t 35 "$c"
for i in {1..75}; do
    if docker logs --since "$since" "$c" 2>&1 | grep -F "GRADEFLOW_DEMO_OK action=$1"; then
        curl -fsS --retry 6 --retry-connrefused --retry-delay 2 http://127.0.0.1:8080/login -o /dev/null
        exit 0
    fi
    sleep 1
done
exit 1
