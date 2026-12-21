#!/usr/bin/env bash
# Builds the site the suite runs against, in a DDEV project of type php (nginx-fpm, no database container):
#
#   https://<project>.ddev.site   the container-management app (Community Edition, its official image at a pinned
#                                 release), through the web container's nginx (site/ddev/nginx-site.conf)
#
# The app manages one Docker engine of its own: a Docker-in-Docker service of the project ("engine"), reached on the
# project's network only (site/ddev/docker-compose.portainer.yaml). The host's Docker socket is never mounted, so
# nothing the suite does can touch a container of the machine. Each service is capped at MEMORY_LIMIT.
#
# What the build puts in the engine (the suite reads these and leaves them as they are):
#   the image alpine:3.21 and the image webship-idle:1.0 made from it (its command sleeps, so its containers keep
#   running); the containers webship-web (running) and webship-worker (exited); the volume webship-data; the network
#   webship-net. Its one environment is named "local".
#
# Settings (environment variables, all optional):
#   PROJECT_NAME      the DDEV project name                          (default portainersteps)
#   SITE_DIR          the project folder                             (default a new temporary folder)
#   APP_VERSION       the release of the app's image                 (default 2.45.6, an LTS release)
#   ENGINE_VERSION    the release of the Docker-in-Docker image      (default 29.10.2)
#   SEED_IMAGE        the image the build pulls into the engine      (default alpine:3.21)
#   ACCOUNT_PASSWORD  the password of the accounts below             (default the workspace's shared test password)
#   MEMORY_LIMIT      the memory cap of each container               (default 1g)
#   START_LOCK        a lock file: `ddev start` runs under `flock -x` on it (machines with several builds at once)
#   ACCOUNTS_ONLY     1: build nothing; write the accounts below again (and their team and access)
#   COUNTS_ONLY       1: build nothing; print what the site holds (accounts, teams, stacks, and the engine's
#                     containers, images, volumes and networks), to compare runs
#
# The accounts are configuration: this script makes them and cucumber.js names them; the features never create or
# delete one. Each signs in with its username.
#   administrator  Administrator  everything: the environment, users, teams, settings
#   user           Standard user  a member of the team "Operators", which may use the environment "local"
#
# Only the open-source Community Edition is used: no licence key, no trial, no sign-in to any vendor service, and
# the app's anonymous statistics are turned off.
set -euo pipefail

PROJECT_NAME="${PROJECT_NAME:-portainersteps}"
APP_VERSION="${APP_VERSION:-2.45.6}"
ENGINE_VERSION="${ENGINE_VERSION:-29.10.2}"
SEED_IMAGE="${SEED_IMAGE:-alpine:3.21}"
IDLE_IMAGE='webship-idle:1.0'
MEMORY_LIMIT="${MEMORY_LIMIT:-1g}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SITE_DIR="${SITE_DIR:-$(mktemp -d)}"
DEFAULT_PASSWORD='dD.123123ddd'
SITE_URL="https://${PROJECT_NAME}.ddev.site"
TEAM='Operators'
ENVIRONMENT='local'

mkdir -p "$SITE_DIR"
SITE_DIR="$(cd "$SITE_DIR" && pwd)"
cd "$SITE_DIR"

# A command in a container of the project, with stdin closed (an open stdin pipe keeps some tools waiting).
in_web() { ddev exec "$1" < /dev/null; }
in_engine() { ddev exec -s engine "$1" < /dev/null; }

# A call to the app's API from the web container (the app is not published on the host). The token of the build's
# session and every request body travel in files only their owner reads, never on a command line.
TOKEN_FILE=.ddev/.app-token
api() {
  local method="$1" path="$2" body="${3:-}" args
  args="-sS --max-time 60 -X ${method} -H 'Content-Type: application/json'"
  [ -s "$TOKEN_FILE" ] && args="${args} -H @/var/www/html/${TOKEN_FILE}"
  [ -n "$body" ] && args="${args} --data-binary @/var/www/html/${body}"
  in_web "curl ${args} http://portainer:9000/api${path}"
}

# A request body in a file only its owner reads: python3 writes the JSON (a password never goes on a command line;
# it comes in through the environment).
body() {
  local file="$1" script="$2"
  (umask 077; python3 -c "$script" > "$file")
}

wait_for_app() {
  local i
  for i in $(seq 1 90); do
    if in_web 'curl -fsS -o /dev/null --max-time 5 http://portainer:9000/api/system/status' > /dev/null 2>&1; then return 0; fi
    sleep 2
  done
  echo "The app did not answer at http://portainer:9000 in the project; the last lines of its log:" >&2
  ddev logs -s portainer --tail 40 < /dev/null >&2 || true
  return 1
}

wait_for_engine() {
  local i
  for i in $(seq 1 90); do
    if in_engine 'docker version --format "{{.Server.Version}}"' > /dev/null 2>&1; then return 0; fi
    sleep 2
  done
  echo "The Docker engine of the project did not answer; the last lines of its log:" >&2
  ddev logs -s engine --tail 40 < /dev/null >&2 || true
  return 1
}

# A session of the administrator, for the build: its token in TOKEN_FILE as an Authorization header line.
sign_in() {
  rm -f "$TOKEN_FILE"
  body .ddev/.auth.json 'import json,os; print(json.dumps({"Username":"administrator","Password":os.environ["P"]}))'
  local answer
  answer="$(api POST /auth .ddev/.auth.json)"
  rm -f .ddev/.auth.json
  (umask 077; printf '%s' "$answer" | python3 -c 'import json,sys; print("Authorization: Bearer " + json.load(sys.stdin)["jwt"])' > "$TOKEN_FILE") || {
    echo "The administrator could not sign in to the app (the build's own session)." >&2
    rm -f "$TOKEN_FILE"
    return 1
  }
}

json() { python3 -c "import json,sys; d=json.load(sys.stdin); $1"; }

# The accounts (see the header), the team of the standard user and its access to the environment. An account that
# is there already gets its role and password back.
write_accounts() {
  export P="${ACCOUNT_PASSWORD:-$DEFAULT_PASSWORD}"
  sign_in
  local users id team_id endpoint_id
  users="$(api GET /users)"
  # administrator: made by the first-run screen's API (it is the account of the build's session).
  id="$(printf '%s' "$users" | json 'print(next((str(u["Id"]) for u in d if u["Username"]=="user"), ""))')"
  if [ -z "$id" ]; then
    body .ddev/.user.json 'import json,os; print(json.dumps({"Username":"user","Password":os.environ["P"],"Role":2}))'
    id="$(api POST /users .ddev/.user.json | json 'print(d["Id"])')"
  else
    body .ddev/.user.json 'import json,os; print(json.dumps({"Role":2,"NewPassword":os.environ["P"]}))'
    api PUT "/users/${id}" .ddev/.user.json > /dev/null
  fi
  rm -f .ddev/.user.json
  echo "  user: standard user (id ${id})"
  team_id="$(api GET /teams | json "print(next((str(t['Id']) for t in d if t['Name']=='${TEAM}'), ''))")"
  if [ -z "$team_id" ]; then
    body .ddev/.team.json "import json; print(json.dumps({'Name':'${TEAM}'}))"
    team_id="$(api POST /teams .ddev/.team.json | json 'print(d["Id"])')"
    rm -f .ddev/.team.json
  fi
  if ! api GET "/teams/${team_id}/memberships" | json "import sys; sys.exit(0 if any(m['UserID']==${id} for m in d) else 1)"; then
    body .ddev/.member.json "import json; print(json.dumps({'UserID':${id},'TeamID':${team_id},'Role':2}))"
    api POST /team_memberships .ddev/.member.json > /dev/null
    rm -f .ddev/.member.json
  fi
  echo "  team ${TEAM}: user is a member (id ${team_id})"
  endpoint_id="$(api GET /endpoints | json "print(next((str(e['Id']) for e in d if e['Name']=='${ENVIRONMENT}'), ''))")"
  body .ddev/.access.json "import json; print(json.dumps({'TeamAccessPolicies':{'${team_id}':{'RoleId':0}}}))"
  api PUT "/endpoints/${endpoint_id}" .ddev/.access.json > /dev/null
  rm -f .ddev/.access.json
  echo "  environment ${ENVIRONMENT}: the team ${TEAM} may use it"
  rm -f "$TOKEN_FILE"
}

# What the site holds, one sorted line each, to compare runs (a run must leave it as it found it).
counts() {
  export P="${ACCOUNT_PASSWORD:-$DEFAULT_PASSWORD}"
  sign_in
  echo "accounts: $(api GET /users | json 'print(" ".join(sorted("%s(%s)" % (u["Username"], u["Role"]) for u in d)))')"
  echo "teams: $(api GET /teams | json 'print(" ".join(sorted(t["Name"] for t in d)) or "none")')"
  echo "stacks: $(api GET /stacks | json 'print(" ".join(sorted(s["Name"] for s in d)) or "none")')"
  echo "environments: $(api GET /endpoints | json 'print(" ".join(sorted(e["Name"] for e in d)))')"
  rm -f "$TOKEN_FILE"
  echo "containers: $(in_engine 'docker ps -a --format "{{.Names}}:{{.State}}"' | sort | tr '\n' ' ')"
  echo "images: $(in_engine 'docker image ls --format "{{.Repository}}:{{.Tag}}"' | sort | tr '\n' ' ')"
  echo "volumes: $(in_engine 'docker volume ls --format "{{.Name}}"' | sort | tr '\n' ' ')"
  echo "networks: $(in_engine 'docker network ls --format "{{.Name}}"' | sort | tr '\n' ' ')"
}

if [ "${ACCOUNTS_ONLY:-}${COUNTS_ONLY:-}" != "" ] && [ ! -f .ddev/config.yaml ]; then
  echo "SITE_DIR=${SITE_DIR} holds no site: give SITE_DIR the folder of the built site." >&2
  exit 1
fi
if [ "${ACCOUNTS_ONLY:-}" = "1" ]; then write_accounts; exit 0; fi
if [ "${COUNTS_ONLY:-}" = "1" ]; then counts; exit 0; fi

# A project of this name somewhere else is somebody else's: never touch it.
if ddev describe "$PROJECT_NAME" -j < /dev/null > /dev/null 2>&1; then
  EXISTING="$(ddev describe "$PROJECT_NAME" -j < /dev/null 2> /dev/null | python3 -c "import json,sys; print(json.load(sys.stdin)['raw']['approot'])" || true)"
  if [ -n "$EXISTING" ] && [ "$EXISTING" != "$SITE_DIR" ]; then
    echo "A DDEV project named $PROJECT_NAME already lives at $EXISTING. Choose another PROJECT_NAME, or delete that project first." >&2
    exit 1
  fi
fi

mkdir -p public
cat > public/index.html <<'HTML'
<!doctype html><title>Served by the container-management app</title><p>Every request of this project goes to the container-management app.</p>
HTML
ddev config --project-type=php --docroot=public --project-name="$PROJECT_NAME" --nodejs-version=24 \
  --webserver-type=nginx-fpm --omit-containers=db < /dev/null
mkdir -p .ddev/nginx_full
cp "$REPO_DIR/site/ddev/nginx-site.conf" .ddev/nginx_full/nginx-site.conf
sed -e "s#@APP_IMAGE@#portainer/portainer-ce:${APP_VERSION}#" -e "s#@ENGINE_IMAGE@#docker:${ENGINE_VERSION}-dind#" \
  -e "s#@MEMORY_LIMIT@#${MEMORY_LIMIT}#g" "$REPO_DIR/site/ddev/docker-compose.portainer.yaml" > .ddev/docker-compose.portainer.yaml
cat > .ddev/docker-compose.memory.yaml <<YAML
# The memory cap of the web container of this project (nginx in front of the app).
services:
  web:
    mem_limit: ${MEMORY_LIMIT}
YAML

if [ -n "${START_LOCK:-}" ]; then
  flock -x "$START_LOCK" ddev start -y < /dev/null
else
  ddev start -y < /dev/null
fi
wait_for_engine
wait_for_app

# The first administrator, at once: the app shuts itself down when nobody makes one within five minutes of its start.
# The app asks for the setup token it wrote in its log at its start (an X-Setup-Token header), read here into a file
# only its owner reads and never printed.
export P="${ACCOUNT_PASSWORD:-$DEFAULT_PASSWORD}"
(umask 077; ddev logs -s portainer < /dev/null 2>&1 | sed -n 's/^setup_token=\([0-9a-f]*\).*/X-Setup-Token: \1/p' | tail -n 1 > "$TOKEN_FILE")
[ -s "$TOKEN_FILE" ] || { echo "The app wrote no setup token in its log." >&2; exit 1; }
body .ddev/.admin.json 'import json,os; print(json.dumps({"Username":"administrator","Password":os.environ["P"]}))'
api POST /users/admin/init .ddev/.admin.json | json 'print("  administrator: id %s" % d["Id"])' || { echo "The first administrator could not be made." >&2; exit 1; }
rm -f .ddev/.admin.json "$TOKEN_FILE"
sign_in
# No anonymous statistics.
body .ddev/.settings.json 'import json; print(json.dumps({"EnableTelemetry": False}))'
api PUT /settings .ddev/.settings.json > /dev/null
rm -f .ddev/.settings.json
# The environment the -H flag made, named "local".
ENDPOINT_ID="$(api GET /endpoints | json 'print(d[0]["Id"])')"
body .ddev/.endpoint.json "import json; print(json.dumps({'Name':'${ENVIRONMENT}'}))"
api PUT "/endpoints/${ENDPOINT_ID}" .ddev/.endpoint.json > /dev/null
rm -f .ddev/.endpoint.json "$TOKEN_FILE"
write_accounts

# What the engine holds before any run.
in_engine "docker pull -q ${SEED_IMAGE}" > /dev/null
in_engine "docker volume create webship-data" > /dev/null
in_engine "docker network create webship-net" > /dev/null
in_engine "docker run -d --name webship-web --network webship-net -v webship-data:/data --label org.webship.role=web ${SEED_IMAGE} sleep infinity" > /dev/null
in_engine "docker run --name webship-worker --label org.webship.role=worker ${SEED_IMAGE} echo done" > /dev/null
# An image of the engine's own, made here from the seed image (no download, no build): a container of it keeps running, so a
# scenario can start, stop and remove one.
in_engine "docker commit --change 'CMD sleep infinity' --change 'LABEL org.webship.role=idle' webship-worker ${IDLE_IMAGE}" > /dev/null
echo "  engine: ${SEED_IMAGE} and ${IDLE_IMAGE}, the containers webship-web (running) and webship-worker (exited), the volume webship-data, the network webship-net"

if [ -n "${GITHUB_ENV:-}" ]; then
  echo "LAUNCH_URL=$SITE_URL" >> "$GITHUB_ENV"
fi
VERSION="$(in_web 'curl -fsS http://portainer:9000/api/system/status' | json 'print(d.get("Version","unknown"))' 2> /dev/null || echo unknown)"
echo "Built the container-management app ${VERSION} (Community Edition) at ${SITE_URL}, managing the Docker engine ${ENGINE_VERSION} of the project"
