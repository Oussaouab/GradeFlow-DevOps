#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
umask 077
# Une seconde initialisation ne doit jamais remplacer les clés du registre.
mkdir secrets
cd secrets
mkdir data
openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:prime256v1 -out ca.key
openssl req -new -x509 -days 1825 -sha256 -key ca.key -subj '/CN=GradeFlow Lab CA' \
  -addext 'basicConstraints=critical,CA:TRUE,pathlen:0' \
  -addext 'keyUsage=critical,keyCertSign,cRLSign' -out ca.crt
openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:prime256v1 -out server.key
openssl req -new -key server.key -subj '/CN=GradeFlow Registry' -out server.csr
openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial -days 365 \
  -sha256 -out server.crt -extfile <(printf '%s\n' 'subjectAltName=IP:172.17.0.1' \
  'extendedKeyUsage=serverAuth' 'basicConstraints=critical,CA:FALSE' 'keyUsage=critical,digitalSignature')
openssl verify -CAfile ca.crt -verify_ip 172.17.0.1 server.crt
openssl rand -hex 32 > password
htpasswd -icB -C 12 htpasswd gradeflow-publisher < password
