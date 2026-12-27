#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
[[ "$(docker context show)" == default && "$(kubectl config current-context)" == minikube ]]
[[ "$(docker inspect gradeflow-jenkins --format '{{.State.Running}}')" == true ]]
agent="$HOME/.local/share/gradeflow-jenkins/agent"
node="$HOME/.local/opt/node-v$(cat .node-version)-linux-x64"
umask 077
mkdir -p "$agent/.ssh" "$agent/cache/trivy" .tmp/jenkins
cp infrastructure/jenkins/secrets/known_hosts "$agent/.ssh/known_hosts"
curl -fsS --max-time 30 http://127.0.0.1:8080/jnlpJars/agent.jar -o .tmp/jenkins/agent.jar
docker run -d --name gradeflow-agent --user 1000:1000 --group-add "$(stat -c %g /var/run/docker.sock)" \
  --network host --cap-drop ALL --security-opt no-new-privileges --memory 4g --cpus 3 \
  --entrypoint /usr/bin/tini -w "$agent" -e HOME="$agent" -e "MINIKUBE_IP=$(minikube -p minikube ip)" \
  -e PATH="/opt/node/bin:/opt/java/openjdk/bin:/usr/local/bin:/usr/bin:/bin" \
  -v "$agent/.ssh:/var/jenkins_home/.ssh:ro" \
  -v "$agent:$agent" -v "$node:/opt/node:ro" -v /usr/local/bin/kubectl:/usr/local/bin/kubectl:ro \
  -v /usr/bin/docker:/usr/bin/docker:ro -v /usr/libexec/docker/cli-plugins/docker-buildx:/usr/libexec/docker/cli-plugins/docker-buildx:ro \
  -v /var/run/docker.sock:/var/run/docker.sock \
  -v "$PWD/infrastructure/registry/secrets/ca.crt:/etc/gradeflow/ca.crt:ro" \
  -v "$PWD/infrastructure/jenkins/secrets/agent-secret:/run/gradeflow-agent:ro" \
  -v "$PWD/.tmp/jenkins/agent.jar:/opt/agent.jar:ro" \
  jenkins-docker -- java -Duser.home="$agent" -jar /opt/agent.jar -url http://127.0.0.1:8080/ \
  -secret @/run/gradeflow-agent -name gradeflow-amd64 -webSocket -workDir "$agent"
