#!/bin/sh
# QReady · Johan Caripson · Apache-2.0
# No installation or download. Forward only the arguments supplied by the user.
set -eu
case $0 in
  */*) directory=${0%/*} ;;
  *) directory=. ;;
esac
case "$directory" in
  -*) directory="./$directory" ;;
esac
if [ ! -x "$directory/qready" ]; then
  printf '%s\n' 'Klienten saknas eller är blockerad. / Client missing or blocked.' >&2
  exit 3
fi
exec "$directory/qready" "$@"
