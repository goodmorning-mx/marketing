#!/bin/sh
# Record only a Git object ID supplied by the deployment platform.
# A frontend process cannot attest to the API, worker, or provider.
map_root=/srv/marketing-dev/dev/architecture
[ -w "$map_root" ] || exit 0
revision=${SOURCE_COMMIT:-}
case "$revision" in
  *[!0-9a-f]*|'') revision='' ;;
esac
if [ "${#revision}" -ne 40 ]; then revision=''; fi
printf '{"frontendCommit":"%s"}\n' "$revision" > "$map_root/revision.json" || :
