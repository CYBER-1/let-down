#!/bin/sh
# Puts the lawn on a Fly.io Sprite of your own. Needs flyctl 0.5.34 or newer and `fly auth login`.
#
#   bin/setup.sh <organization> [name of the Sprite] [your time zone] [your first name]
#   bin/setup.sh personal lawn America/Los_Angeles Robin
#
# Afterwards connect a model in the Fly.io dashboard, and if you like a mailbox for Gary and Box (README, "Connect"). No
# key is ever copied to the machine.
set -eu
ORG=${1:?which organization? See: fly orgs list}; NAME=${2:-lawn}; ZONE=${3:-America/Los_Angeles}; OWNER=${4:-}
HERE=$(cd "$(dirname "$0")/.." && pwd)
on() { fly sprites exec -o "$ORG" -s "$NAME" -- sh -lc "$1"; }

fly sprites create -o "$ORG" "$NAME" --skip-console
tar czf - -C "$HERE" --exclude .git --exclude data --exclude node_modules --exclude house . | base64 | fly sprites exec -o "$ORG" -s "$NAME" -- sh -lc 'mkdir -p ~/lawn && base64 -d | tar xzf - -C ~/lawn'
on "printf 'export LETDOWN_ZONE=%s\nexport LETDOWN_NAME=%s\n' '$ZONE' '$OWNER' > ~/lawn/.env"

# The page. A Sprite sleeps when nobody looks and wakes up with the next visitor.
fly sprites services register -o "$ORG" -s "$NAME" http --port 8080 -- sh -lc '. ~/lawn/.env && PORT=8080 exec node ~/lawn/server/index.js'
fly sprites config update -o "$ORG" "$NAME" --url-auth public

# Gary's rounds, every morning at seven
fly sprites automations create -o "$ORG" "$NAME" rounds --cron '0 7 * * *' --timezone "$ZONE" --exec --after sleep_if_woken --timeout 10m -- /bin/sh -lc 'sh ~/lawn/bin/rounds.sh >> ~/lawn/data/rounds.log 2>&1'

echo "Your gate, for your own browser only:"
on 'until [ -s ~/lawn/data/gate-key ]; do sleep 1; done; echo "/me?key=$(cat ~/lawn/data/gate-key)"'
