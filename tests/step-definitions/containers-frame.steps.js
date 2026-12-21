/**
 * @file The frame of the app: environments on the home page, the sidebar, the dashboard of an environment, the
 * notices and the details tables of a page.
 */
const { When, Then } = require('@cucumber/cucumber');
const h = require('./containers-helpers');

/**
 * Open an environment from the home page, by its card; with no name, the environment of
 * worldParameters.containers.environment ("local"). The sidebar then shows the environment's pages.
 *
 * Example #1: When I open the environment "local"
 * Example #2: Given I open the environment
 * Example #3: And we open the environment "local"
 * Example #4: When open the environment
 * Example #5: Given I open the environment "production"
 */
When(/^(?:I |we )*open the environment(?: "([^"]*)")?$/, async function (name) {
  await h.openEnvironment(this, name || h.defaultEnvironment(this));
});

/**
 * The home page lists an environment (a card with its name), or does not: an account sees only the environments its
 * teams may use.
 *
 * Example #1: Then the environment "local" should be listed
 * Example #2: Then the environment "production" should not be listed
 * Example #3: And the environment "local" should be listed
 * Example #4: Then environment "local" should be listed
 * Example #5: But the environment "staging" should not be listed
 */
Then(/^(?:the )*environment "([^"]*)" should( not)* be listed$/, async function (name, not) {
  await h.openPage(this, 'home');
  const card = h.environmentCard(this, name);
  const list = this.page.locator(h.sel(this, 'environment list'));
  const hint = not ? 'an environment is listed for every account its teams may use; check its access.' : 'name the environment as the home page shows it; an account sees only the environments its teams may use.';
  // The list shows once the app has read the environments: wait for it, then for the card to come or go.
  await h.shown(this, list, { message: 'The home page shows no list of environments.', found: async () => h.headings(this), hint: 'sign in first: Given I am logged in as "administrator"' }, 'page');
  if (not) {
    await h.gone(this, card, { message: `The home page lists the environment "${name}".`, found: async () => `the environments ${h.quoted(await h.environmentNames(this))}`, hint });
  } else {
    await h.shown(this, card, { message: `The home page lists no environment "${name}".`, found: async () => `the environments ${h.quoted(await h.environmentNames(this))}`, hint }, 'step');
  }
});

/**
 * The state the home page shows on an environment's card ("Up" or "Down").
 *
 * Example #1: Then the environment "local" should be "Up"
 * Example #2: Then the environment "local" should not be "Down"
 * Example #3: And the environment "local" should be "Up"
 * Example #4: Then environment "local" should be "Up"
 * Example #5: Then the environment "remote" should be "Down"
 */
Then(/^(?:the )*environment "([^"]*)" should( not)* be "([^"]*)"$/, async function (name, not, state) {
  await h.openPage(this, 'home');
  const card = h.environmentCard(this, name);
  await h.shown(this, card, {
    message: `The home page lists no environment "${name}".`,
    found: async () => `the environments ${h.quoted(await h.environmentNames(this))}`,
    hint: 'name the environment as the home page shows it.',
  }, 'page');
  const badge = card.first().getByLabel('status-badge');
  await h.eventually(this, async () => h.clean(await badge.first().innerText()), (now) => (now === state) !== !!not, {
    message: not ? `The environment "${name}" is "${state}".` : `The environment "${name}" is not "${state}".`,
    found: (now) => `its card says "${now}"`,
    hint: 'the card shows "Up" when the app reaches the environment\'s Docker engine, "Down" when it does not.',
  });
});

/**
 * Open a page from the sidebar by its link, opening the group the link is in when it is closed ("Teams" is in
 * "User-related"). A page of an environment ("Containers", "Images") opens the environment of
 * worldParameters.containers.environment first when none is open.
 *
 * Example #1: When I open "Containers" from the sidebar
 * Example #2: When I open "Teams" from the sidebar
 * Example #3: And we open "Volumes" from the sidebar
 * Example #4: When open "Dashboard" from the sidebar
 * Example #5: When I open "Home" from the sidebar
 */
When(/^(?:I |we )*open "([^"]*)" from the sidebar$/, async function (name) {
  const environmentPages = ['Dashboard', 'Templates', 'Stacks', 'Containers', 'Images', 'Networks', 'Volumes', 'Events', 'Host'];
  if (!/^https?:/.test(this.page.url())) await h.openPage(this, 'home');
  if (environmentPages.includes(name) && !(await h.currentEnvironment(this))) {
    await h.openEnvironment(this, h.defaultEnvironment(this));
  }
  const link = await h.sidebarLink(this, name);
  if (!link) {
    throw h.failure(this.page, `The sidebar has no link "${name}".`, {
      found: `the links ${h.quoted(await h.sidebarLinks(this))}`,
      hint: 'name a link as the sidebar shows it, letter case included; an account that is not an administrator sees fewer links.',
    });
  }
  await h.clickLocator(this.page, link, name, { world: this });
});

/**
 * The sidebar offers a link, or does not (an account that is not an administrator has no "Users" or "Settings").
 *
 * Example #1: Then the sidebar should offer "Users"
 * Example #2: Then the sidebar should not offer "Users"
 * Example #3: And the sidebar should offer "Containers"
 * Example #4: Then sidebar should not offer "Settings"
 * Example #5: But the sidebar should not offer "Teams"
 */
Then(/^(?:the )*sidebar should( not)* offer "([^"]*)"$/, async function (not, name) {
  const link = await h.sidebarLink(this, name);
  if (!!link === !!not) {
    throw h.failure(this.page, not ? `The sidebar offers "${name}".` : `The sidebar does not offer "${name}".`, {
      found: `the links ${h.quoted(await h.sidebarLinks(this))}`,
      hint: not ? 'the account may open it: check the account the scenario signs in as.' : 'name a link as the sidebar shows it; an account that is not an administrator sees fewer links.',
    });
  }
});

/**
 * The dashboard of an environment counts what the environment holds: stacks, containers, images, volumes, networks
 * (the number on the tile of that kind). The count is read again until it holds.
 *
 * Example #1: Then the dashboard should count 2 containers
 * Example #2: Then the dashboard should count 1 image
 * Example #3: And the dashboard should count 0 stacks
 * Example #4: Then dashboard should count 1 volume
 * Example #5: Then the dashboard should not count 0 networks
 */
Then(/^(?:the )*dashboard should( not)* count (\d+) (stacks?|containers?|images?|volumes?|networks?)$/, async function (not, count, kind) {
  const word = kind.replace(/s$/, '');
  const tile = this.page.getByRole('link').filter({ hasText: new RegExp(`\\d+\\s*${word}s?(?![a-z])`, 'i') });
  await h.shown(this, tile, {
    message: `The page shows no "${word}" tile of a dashboard.`,
    found: async () => h.headings(this),
    hint: 'open the dashboard first: When I open "Dashboard" from the sidebar',
  }, 'page');
  const read = async () => {
    const text = h.clean(await tile.first().innerText());
    const match = text.match(new RegExp(`(\\d+)\\s*${word}s?(?![a-z])`, 'i'));
    return match ? Number(match[1]) : null;
  };
  await h.eventually(this, read, (n) => (n === Number(count)) !== !!not, {
    message: not ? `The dashboard counts ${count} ${kind}.` : `The dashboard does not count ${count} ${kind}.`,
    found: (n) => `the ${word} tile counts ${n}`,
    hint: 'count what the environment holds as its list shows it: When I open "Containers" from the sidebar',
  });
});

/**
 * A notice at the top of the page (a toast) says a text, of any kind or of one kind (success, error, warning, info);
 * "not" waits until no such notice shows. The text may be the notice's title or a part of its message.
 *
 * Example #1: Then I should see the notice "Container successfully removed"
 * Example #2: Then I should see the success notice "Volume successfully created"
 * Example #3: And we should see the error notice "Unauthorized"
 * Example #4: Then should not see the notice "Failure"
 * Example #5: Then I should not see the error notice "Unable to remove"
 */
Then(/^(?:I |we )*should( not)* see the(?: (success|error|warning|info))* notice "([^"]*)"$/, async function (not, kind, text) {
  const matches = (list) => list.some((n) => (!kind || n.kind === kind) && (n.title === text || n.message.includes(text)));
  await h.eventually(this, () => h.notices(this), (list) => matches(list) !== !!not, {
    message: not ? `The page shows the${kind ? ` ${kind}` : ''} notice "${text}".` : `The page shows no${kind ? ` ${kind}` : ''} notice "${text}".`,
    found: (list) => (list.length ? `the notices ${h.quoted(list.map((n) => `${n.kind}: ${n.title} ${n.message}`.trim()))}` : 'no notice'),
    hint: not ? 'a notice closes by itself after a few seconds; check what the action before did.' : 'use the text of the notice as it shows (its title, or a part of its message); a notice closes by itself after a few seconds, so check it right after the action.',
  });
});

/**
 * A row of the details tables of the page (a container's page: "Name", "Status", "Created"...) shows a text; the
 * value is read again until it holds.
 *
 * Example #1: Then the "Status" detail should show "Running"
 * Example #2: Then the "Name" detail should show "webship-web"
 * Example #3: And the "Status" detail should not show "Exited"
 * Example #4: Then "Ownership" detail should show "administrators"
 * Example #5: Then the "URL" detail should show "engine:2375"
 */
Then(/^(?:the )*"([^"]*)" detail should( not)* show "([^"]*)"$/, async function (label, not, text) {
  await this.smartSettle();
  const value = await h.eventually(this, () => h.detailValue(this, label), (v) => v !== null && v.includes(text) !== !!not, {
    message: not ? `The "${label}" detail shows "${text}".` : `The "${label}" detail does not show "${text}".`,
    found: (v) => (v === null ? 'no detail of that name' : `it shows "${h.excerpt(v, 120)}"`),
    hint: 'name a detail by the first cell of its row, as the page shows it; open the page first: When I open the row "webship-web"',
  }).catch(async (e) => {
    if ((await h.detailValue(this, label)) !== null) throw e;
    throw h.failure(this.page, `The page shows no detail "${label}".`, {
      found: `the details ${h.quoted(await h.detailNames(this))}`,
      hint: 'name a detail by the first cell of its row, letter case included.',
    });
  });
  return value;
});
