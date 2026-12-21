<p align="center"><img src="https://raw.githubusercontent.com/webship/portainer-ce-steps/2.0.x/assets/logo.svg" alt="Portainer logo" width="120"></p>

# portainer-ce-steps

[![Test](https://github.com/webship/portainer-ce-steps/actions/workflows/test.yml/badge.svg)](https://github.com/webship/portainer-ce-steps/actions/workflows/test.yml)

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/portainer-ce-steps) · [GitHub](https://github.com/webship/portainer-ce-steps) · [Issues](https://github.com/webship/portainer-ce-steps/issues) · [Changelog](https://github.com/webship/portainer-ce-steps/blob/2.0.x/CHANGELOG.md) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

Cucumber step definitions for testing Portainer CE (the Community Edition, 2.45 LTS), the container-management app,
with [webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built on Playwright and
Cucumber-js. The pack covers what a person does in the app every day:

- **the session**: the sign-in page and its refusal, who is signed in (the user menu at the top of the page), signing
  out from that menu;
- **environments and the frame**: the environments the home page lists and their state, opening one, the sidebar (its
  groups opened) and what it offers an account, the dashboard's counts, the details tables of a page, the notices;
- **lists** (containers, images, volumes, networks, stacks, users, teams): the search box, the rows and their cells
  (read by column header), a row's state waited for, the check box of a row, the buttons above a list, a row opened;
- **forms**: a box that offers choices (an image, a team), a switch, a choice drawn as a card, the compose file of a
  stack, a form sent by its button;
- **the app's own API**: a thing of the environment removed when it is there (the clean-up of a scenario), and a thing
  that should or should not exist.

Each step waits for what a person waits for (the rows of a list, a container's new state, the notice after an action,
the options of a box). No step waits on the clock.

No step phrase names the system: a scenario reads `When I press "Stop" above the list` and
`Then the row "webship-test-web" should show "exited" in the "State" column`.

Portainer CE is under the zlib licence. Only the Community Edition is used: no licence key, no trial, no Business
feature, no sign-in to any vendor service. The pack's test site manages **a Docker engine of its own** (Docker in
Docker, in the site's DDEV project): the machine's Docker socket is never mounted, so a scenario can never touch a
container of the machine.

CI builds that site with [DDEV](https://ddev.com) on the runner, runs the whole suite against it twice on every push
and pull request (Node.js 24 and 26), checks after each run that the site holds what it held before, then runs the
assertions that must fail. See [The test site](#the-test-site) and
[`.github/workflows/test.yml`](.github/workflows/test.yml).

## Logging in first

Most scenarios start by signing in, so these are the steps to know first:

| Step | What it does |
| --- | --- |
| `Given I log in as "user"` | Signs in as an account of the users registry, by its handle, through the sign-in page; fails when the app refuses it |
| `Given I am logged in as "administrator"` | The same, as the first step of a scenario |
| `When I try to log in as "user" with a wrong password` / `… with the username "…" and the password "…"` | Sends the sign-in form and asserts nothing: for scenarios about the sign-in itself |
| `Then the login should be refused with "Unable to login"` | The refusal under the sign-in form |
| `Then I should be logged in as "user"` / `Then I should be logged in` / `should not be logged in` | The user menu shows the account's username |
| `When I log out` | The user menu, then "Log out" |

```gherkin
Scenario: A standard user signs in and out
  Given I log in as "user"
  Then I should be logged in as "user"
  When I log out
  Then I should not be logged in
```

## From nothing to a green run

What the machine needs: Docker, [DDEV](https://ddev.com), git, and Node.js 24 or later with npm. The site runs in one
DDEV project of three containers (nginx, the app and its Docker engine), each capped at 1 GB; about 160 MB in use.

**1. The site.** Either way makes the same site: Portainer CE 2.45.6 managing its own engine, the test content of
[The test site](#the-test-site), and the accounts `administrator` and `user`.

The pack's own build script (the one CI runs) makes it in a DDEV project; its accounts have the password
`dD.123123ddd`:

```bash
git clone https://github.com/webship/portainer-ce-steps.git
SITE_DIR="$PWD/portainer-site" portainer-ce-steps/.github/scripts/build-ddev-site.sh
```

The site answers at `https://portainersteps.ddev.site`.

In the [Webship Workspace](https://github.com/webship/workspace) (container-based, DDEV by default), its plugin for this
app builds the same site in a sites folder and wires this pack into the testing setup of the site. Its accounts are
the same two, with the workspace's shared password. A new workspace has the `dev/` sites folder:

```bash
bash core/scripts/plugins.sh --require @webship.co/workspace-portainer-ce --with-needs
bash core/scripts/plugins.sh --activate portainer-ce --with-needs
bash core/scripts/plugins.sh --install portainer-ce
bash dev/cmd-portainer-ce-project.sh portainercesite --install --add-users
bash dev/cmd-tools-testing.sh portainercesite --run
```

That site answers at `https://portainercesite.ddev.site`.

**2. A test project.**

```bash
mkdir container-tests && cd container-tests
npm init -y
npm install --save-dev webship-js @webship-js/portainer-ce-steps
npx init-webship-js
```

**3. `cucumber.js`.** Add the pack's step definitions after webship-js's own, and give the world its parameters:

```javascript
requireModule: ['tsx/cjs'],
require: [
  'node_modules/webship-js/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/portainer-ce-steps/tests/step-definitions/**/*.js',
],
tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail',
worldParameters: {
  // The browser logs "Failed to load resource ... status of N" for a wrong password (422), a page a role may not
  // open (403) and a thing that is not there (404).
  javascript: { mode: 'warn', levels: ['error'], ignore: 'status of (401|403|404|422)' },
  launchUrl: process.env.LAUNCH_URL || 'https://portainersteps.ddev.site',
  // By handle; the username is what the sign-in page asks for (WEBSHIP_USER_<HANDLE>_USERNAME and _PASSWORD replace
  // them).
  users: {
    administrator: { username: 'administrator', password: 'dD.123123ddd' },
    user: { username: 'user', password: 'dD.123123ddd' },
  },
  // The waits of the pack's steps, in milliseconds: an element about to be used, what a step waits to see after an
  // action, a page to load. WEBSHIP_WAIT_LOOKUP, WEBSHIP_WAIT_STEP and WEBSHIP_WAIT_PAGE win.
  timeouts: { lookup: 5000, step: 15000, page: 30000 },
  // The environment a step opens when the scenario names none (CONTAINERS_ENVIRONMENT wins), and the account the
  // clean-up steps use the app's API as (default "administrator").
  containers: { environment: 'local' },
  // … webship-js's own parameters (minWaitTime, screenshot …)
},
```

This repository's own [`cucumber.js`](cucumber.js) is a whole example.

**4. A feature.** Copy one of the pack's features (they ship in
`node_modules/@webship-js/portainer-ce-steps/tests/features/`, and the compose file the stacks feature uploads in
`tests/assets/`) into your `tests/features/`, or write one:

```gherkin
@containers
Feature: The containers list
  Scenario: The list shows the containers and their state
    Given I am logged in as "administrator"
    When I open "Containers" from the sidebar
    Then the list should have a row with:
      | Name  | webship-worker |
      | State | exited         |
    When I search the list for "worker"
    Then the list should show 1 row
```

**5. Run.** Set `LAUNCH_URL` to the site's address (the default is the build script's), and run:

```bash
LAUNCH_URL=https://portainersteps.ddev.site npx cucumber-js
LAUNCH_URL=https://portainercesite.ddev.site npx cucumber-js     # the Workspace's site
npx cucumber-js tests/features/containers.feature              # one feature
CUCUMBER_TAGS=@containers npx cucumber-js                      # one tag
```

## Install

```bash
npm install --save-dev webship-js @webship-js/portainer-ce-steps
```

Then add its steps to `cucumber.js`, after those of webship-js, as in [From nothing to a green run](#from-nothing-to-a-green-run).

The pack shares no phrase with webship-js, and loads beside the visual comparison pack (`@webship-js/diffy-steps`).
Packs for other systems use some of the same words (`I log out`, `I should be logged in as "…"`, `I search the list
for "…"`, `I choose "…" in the "…" field`): a project that tests two systems loads each pack in a profile of its own.

In the [Webship Workspace](https://webship.co/docs/webship-workspace/1.0.x) (container-based, DDEV by default), the
[`@webship.co/workspace-portainer-ce`](https://github.com/webship/workspace-portainer-ce) plugin builds the site and
wires this pack into its tests: see [its Install section](https://github.com/webship/workspace-portainer-ce#install).

## Steps

Each step's JSDoc in [`tests/step-definitions/`](tests/step-definitions) gives five ways to write it and what it says
when it fails.

### Environments and the frame

| Step | What it does |
| --- | --- |
| `Then the environment "local" should be listed` / `should not be listed` | A card of the home page |
| `Then the environment "local" should be "Up"` / `should not be` | The state on the card |
| `When I open the environment "local"` / `When I open the environment` | Its card; with no name, the one of `worldParameters.containers.environment` |
| `When I open "Containers" from the sidebar` | Opens a closed group when the link is in one; a page of an environment opens the environment first when none is open |
| `Then the sidebar should offer "Users"` / `should not offer` | What the account is offered |
| `Then the dashboard should count 2 containers` / `… 1 image`, `stacks`, `volumes`, `networks` / `should not count` | The number on a tile of the dashboard |
| `Then I should see the success notice "Container successfully created"` / `the error notice` / `the notice` / `should not see` | A notice at the top of the page, of a kind when the step names one |
| `Then the "Status" detail should show "Running"` / `should not show` | A row of the details tables of a page |

### Lists

| Step | What it does |
| --- | --- |
| `When I search the list for "worker"` / `When I search the "Images" list for "alpine"` | The list's search box |
| `Then the "Containers" list should have a row "webship-web"` / `should not have` | A row by its name (the first column), waited for |
| `Then the list should have a row with:` and a table of `\| column \| value \|` lines / `should not have` | A row holding those cells, by column header |
| `Then the row "webship-web" should show "running" in the "State" column` / `should not show` | A cell of a row, read again until it holds |
| `Then the list should show 2 rows` | The rows of the page |
| `When I select the row "webship-test-web"` / `When I unselect the row "…"` | The row's check box |
| `When I press "Stop" above the list` / `… above the "Volumes" list` | A button of the list's toolbar ("Start", "Remove", "Add container" …) |
| `When I open the row "webship-web"` | The page of a row |

webship-js's own `When I click "Remove" in the modal` answers the question the app asks before it removes something.

### Forms

| Step | What it does |
| --- | --- |
| `When I choose "webship-idle:1.0" in the "Image" field` | Types into a box that offers choices and picks the choice |
| `When I turn off the "Always pull the image" switch` / `turn on` | A switch, clicked by its label as a person does |
| `When I pick the "Upload" choice` | A choice drawn as a card (a radio button under it) |
| `When I upload the compose file "compose.yml"` | The compose file of a new stack (from `tests/assets/`) |
| `When I submit the form with "Deploy the container"` | The form's button, by the name a person reads on it |

webship-js's own `When I fill in "Name" with "…"` fills the text fields.

### The app's own API

| Step | What it does |
| --- | --- |
| `Given there is no container "webship-test-web"` / `volume`, `network`, `image`, `stack`, `team` | Removes it when it is there (as `worldParameters.containers.apiUser`, default `administrator`): a scenario's clean-up |
| `Then the container "webship-test-web" should exist` / `should not exist` | The app's API lists it (or not), read again until it holds |

## Rules of a suite

- **Accounts are configuration.** The build makes them; a scenario never creates or deletes one.
- **What a scenario makes, it removes.** Name things `webship-test-…`, start a scenario that makes one with
  `Given there is no container "…"` (or volume, network, image, stack, team), so a run that stopped half way leaves
  nothing a second run trips on.
- **The test content of the build is read, never changed.**

## What the app does that a suite meets

- A list forgets its checked rows after an action: check the row again before the next one.
- Removing a container, a volume, a network, a stack or a team asks first, in a dialog.
- The add forms of teams and stacks label their name "Name*": `When I fill in "Name*" with "…"`.
- Some buttons keep the hidden text of their spinner (`Create the network` holds `Creating network...`): send a form
  with `When I submit the form with "…"`, which finds a button by the name a person reads (webship/webship-js#794).
- The switches draw their slider in a second label around the box: the switch step clicks the label beside it
  (webship/webship-js#793). The choices drawn as cards cover their radio buttons: `I pick the "…" choice` clicks the
  card (webship/webship-js#795).
- A volume in no container's use shows "Unused" beside its name; the steps read the name before it.
- A container of `alpine` exits at once: the build makes `webship-idle:1.0`, whose containers keep running. Turn off
  "Always pull the image": the image is the engine's own.
- The sign-in form's fields are named by their placeholders; a refusal shows "Unable to login" under the form and a
  "Failure" notice.
- A notice closes itself a few seconds after it shows; the team page shows none when a team is removed.

## Users and roles

| User | Role | What they can do |
| --- | --- | --- |
| `administrator` | Administrator | Everything: the environment, users, teams, settings |
| `user` | Standard user, in the team `Operators` | Use the environment `local` (the team may); no administration pages |

## The test site

The build script [`.github/scripts/build-ddev-site.sh`](.github/scripts/build-ddev-site.sh) makes the site in a DDEV
project of type `php` (nginx, no database container), Node.js 24, with two more services
([`site/ddev/docker-compose.portainer.yaml`](site/ddev/docker-compose.portainer.yaml)), each container capped at 1 GB:

1. `engine`: a Docker engine of the project's own (`docker:29.10.2-dind`), on the project's network only
   (`tcp://engine:2375`, never published on the machine);
2. `portainer`: the app from its official image (`portainer/portainer-ce:2.45.6`, an LTS release), with that engine
   as its one environment, renamed `local`; nginx ([`site/ddev/nginx-site.conf`](site/ddev/nginx-site.conf)) sends
   the project's address to it, WebSockets included;
3. the first administrator through the app's first-run API at once (the app shuts itself down when nobody makes one
   within five minutes), with the setup token the app writes in its log, read into a file and never printed; the
   app's anonymous statistics off;
4. the account `user`, the team `Operators` and its access to `local`, each request body in a file only its owner
   reads;
5. in the engine: the images `alpine:3.21` and `webship-idle:1.0` (made from it with `docker commit`, its command
   sleeps), the containers `webship-web` (running) and `webship-worker` (exited), the volume `webship-data`, the
   network `webship-net`.

Settings: `PROJECT_NAME`, `SITE_DIR`, `APP_VERSION`, `ENGINE_VERSION`, `SEED_IMAGE`, `ACCOUNT_PASSWORD`,
`MEMORY_LIMIT`, `START_LOCK`; `ACCOUNTS_ONLY=1` makes the accounts again, `COUNTS_ONLY=1` prints what the site holds.

The app has no end-to-end suite of its own to learn from (its repository holds unit tests); the steps come from the
app as it is, explored in a browser.

## Not covered

- Swarm, Kubernetes, Edge and agent environments; registries; app templates; the web editor of a stack (a code
  editor; a stack is uploaded as a compose file); a container's console and its logs page; the Business Edition and
  its features; sign-in through an outside identity provider; other languages than English.

## Licence

MIT, see [LICENSE](LICENSE).

---

Logo: Portainer, from [Simple Icons](https://simpleicons.org) 16.37.0 (CC0-1.0), filled with the brand colour the set
lists (#13BEF9).
