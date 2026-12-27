#!/usr/bin/env bash
# À exécuter en administrateur dans Lab-DevOps2.
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
cd "$(dirname "$0")"
cfg=/etc/nagios4/nagios.cfg
conf=/etc/nagios4/conf.d/gradeflow.cfg
plugins=/usr/local/lib/gradeflow-nagios
logs=/var/log/nagios4/gradeflow
[[ $EUID == 0 && -f $cfg ]]
grep -qx 'interval_length=60' "$cfg"
grep -qx 'cfg_dir=/etc/nagios4/conf.d' "$cfg"
systemctl is-active --quiet nagios4 apache2
validate() { runuser -u nagios -- /usr/sbin/nagios4 -v "$cfg"; }
validate
umask 077
backup=$(mktemp -d /var/backups/gradeflow-nagios.XXXXXXXX)
echo "Sauvegarde $backup"
install -d -o root -g root -m 0755 "$plugins"
install -d -o root -g adm -m 0751 "$logs"
if [[ ! -e "$logs/notifications.log" ]]; then
    install -m 0640 -o nagios -g adm /dev/null "$logs/notifications.log"
fi
[[ $(stat -c '%U:%G:%a' "$logs/notifications.log") == nagios:adm:640 ]]
targets=("$plugins/check_gradeflow.py" "$plugins/notify_gradeflow.py" "$conf")
for f in "${targets[@]}"; do
    [[ ! -L "$f" ]]
    if [[ -e "$f" ]]; then cp -p "$f" "$backup/"; fi
done
restore() {
    trap - ERR INT TERM
    for f in "${targets[@]}"; do
        if [[ -f "$backup/${f##*/}" ]]; then
            cp -p "$backup/${f##*/}" "$f"
        else
            rm -f -- "$f"
        fi
    done
    validate && systemctl reload nagios4
    exit 1
}
trap restore ERR INT TERM
install -m 0755 check_gradeflow.py notify_gradeflow.py "$plugins/"
for mode in interface api calcul readiness latence; do
    runuser -u nagios -- "$plugins/check_gradeflow.py" "$mode"
done
install -m 0644 gradeflow.cfg "$conf"
validate
systemctl reload nagios4
trap - ERR INT TERM
