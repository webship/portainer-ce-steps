/**
 * @file The helpers of the container-management steps: no step is defined here.
 *
 * Every wait takes its length from webship-js's waitBudget (worldParameters.timeouts, or the WEBSHIP_WAIT_* variables);
 * every fill, press and pick goes through webship-js's own helpers (fillLocator, clickLocator, chooseOption,
 * setChecked); every failure goes through failure(), so it says what was looked for, what is there, the page and the
 * next step to try.
 *
 * The app draws each list as a region named by its heading ("Containers", "Images", ...) with a search box, the
 * buttons of its actions and a table; its forms label their fields; its notices are toasts. The steps find what a
 * person reads, and use the few hooks of tests/selectors/containers.json (named selectors a project may set to its
 * own) only to know which part of the page they are in.
 */
const path = require('path');
const fs = require('fs');
const {
  waitBudget, eventually, clickLocator, chooseOption, readRows, fillLocator, oneVisible, failure, isTimeout, excerpt,
  gotoUrl, resolveUrl, ifShown, resolveUser, sendRequest, setChecked, resolveAssetFile,
} = require('webship-js/tests/step-definitions/webship');

/** The selector preset of this pack: names a project may set to its own selectors in worldParameters.selectors.css. */
const PRESET_FILE = path.join(__dirname, '..', 'selectors', 'containers.json');
const PRESET = JSON.parse(fs.readFileSync(PRESET_FILE, 'utf8'));

/**
 * Adds the preset's names the project has not set itself (the project's own selectors win).
 *
 * @param {object} world - The cucumber World.
 */
function mergeSelectorPreset(world) {
  world.__selectorsCss = world.__selectorsCss || {};
  world.__selectorsXpath = world.__selectorsXpath || {};
  for (const [name, selector] of Object.entries(PRESET.css)) {
    if (!(name in world.__selectorsCss) && !(name in world.__selectorsXpath)) world.__selectorsCss[name] = selector;
  }
}

/**
 * A named selector of the registry, or the preset's.
 *
 * @param {object} world - The cucumber World.
 * @param {string} name - A name of tests/selectors/containers.json, such as "notice".
 * @returns {string}
 */
function sel(world, name) {
  const css = world && world.__selectorsCss && world.__selectorsCss[name];
  return (typeof css === 'string' && css.trim()) ? css : PRESET.css[name];
}

/** The settings of this pack (worldParameters.containers). */
function settings(world) {
  return (world.parameters && world.parameters.containers) || {};
}

/** The environment a step opens when the scenario names none. */
function defaultEnvironment(world) {
  return settings(world).environment || 'local';
}

/**
 * The address of a page of the app: launchUrl, then the page's own route ("#!/home").
 *
 * @param {object} world - The cucumber World.
 * @param {string} route - A route such as "home" or "1/docker/containers".
 * @returns {string}
 */
function appUrl(world, route) {
  return resolveUrl(world.parameters.launchUrl, `/#!/${route.replace(/^\/+/, '')}`);
}

/**
 * Opens a page of the app and lets it settle.
 *
 * @param {object} world - The cucumber World.
 * @param {string} route - A route such as "auth".
 */
async function openPage(world, route) {
  await gotoUrl(world.page, appUrl(world, route));
  await world.smartSettle();
}

/** Escapes a text for a regular expression. */
function escape(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** A regular expression that matches a whole text, white space collapsed. */
function wholeText(text) {
  return new RegExp(`^\\s*${escape(String(text).trim()).replace(/\s+/g, '\\s+')}\\s*$`);
}

/** Collapses white space. */
function clean(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

/** Quotes a list of texts for a message: "a", "b", "c". */
function quoted(list) {
  return list.length ? list.map((t) => `"${excerpt(t, 80)}"`).join(', ') : 'none';
}

/** The texts of the visible matches of a locator, white space collapsed, each once. */
async function visibleTexts(locator) {
  const texts = await locator.evaluateAll((els) => els
    .filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden')
    .map((e) => (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean));
  return [...new Set(texts)];
}

/** The headings of the page, for a message. */
async function headings(world) {
  return `the headings ${quoted(await visibleTexts(world.page.getByRole('heading')))}`;
}

/**
 * Waits for a locator to show, or fails with a message of the step's own.
 *
 * @param {object} world - The cucumber World.
 * @param {import('playwright').Locator} locator - What must show.
 * @param {object} miss - { message, found (a function returning the text), hint }.
 * @param {string} [kind] - The wait length: 'lookup' (default), 'step' or 'page'.
 */
async function shown(world, locator, miss, kind = 'lookup') {
  try {
    await locator.first().waitFor({ state: 'visible', timeout: waitBudget(world, kind) });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(world.page, miss.message, {
      found: miss.found ? await miss.found() : undefined,
      hint: miss.hint,
    });
  }
}

/**
 * Waits for a locator to be gone (detached or hidden), or fails with a message of the step's own.
 *
 * @param {object} world - The cucumber World.
 * @param {import('playwright').Locator} locator - What must go.
 * @param {object} miss - { message, found, hint }.
 * @param {string} [kind] - The wait length: 'step' (default).
 */
async function gone(world, locator, miss, kind = 'step') {
  try {
    await locator.first().waitFor({ state: 'hidden', timeout: waitBudget(world, kind) });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(world.page, miss.message, {
      found: miss.found ? await miss.found() : undefined,
      hint: miss.hint,
    });
  }
}

// ---------------------------------------------------------------------------
// The session
// ---------------------------------------------------------------------------

/** The user menu at the top of every page of an open session (it shows the username). */
function userMenu(world) {
  return world.page.locator(sel(world, 'user menu'));
}

/** The sign-in form. */
function loginForm(world) {
  return world.page.locator(sel(world, 'login form'));
}

/**
 * Who is signed in, from the user menu at the top of the page: the username, or null when the page shows the sign-in
 * form, once the page has drawn either.
 *
 * @param {object} world - The cucumber World.
 * @returns {Promise<string|null>}
 */
async function signedInAs(world) {
  const menu = userMenu(world);
  try {
    await menu.or(loginForm(world)).first().waitFor({ state: 'visible', timeout: waitBudget(world, 'page') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    return null;
  }
  if (!(await menu.filter({ visible: true }).count())) return null;
  return clean(await menu.first().innerText());
}

// ---------------------------------------------------------------------------
// Environments and the sidebar
// ---------------------------------------------------------------------------

/** The sidebar of the app. */
function sidebar(world) {
  return world.page.locator(sel(world, 'sidebar')).first();
}

/** The environment cards of the home page, by name: the card whose name reads so, whole. */
function environmentCard(world, name) {
  return world.page.locator(sel(world, 'environment list')).locator(sel(world, 'environment card'))
    .filter({ has: world.page.locator('span').filter({ hasText: wholeText(name) }) });
}

/** The names of the environments the home page lists. */
async function environmentNames(world) {
  const cards = world.page.locator(sel(world, 'environment list')).locator(sel(world, 'environment card'));
  return cards.evaluateAll((els) => els.map((e) => {
    const name = e.querySelector('span.font-bold, span');
    return (name ? name.textContent : e.textContent || '').replace(/\s+/g, ' ').trim();
  }));
}

/**
 * Opens an environment from the home page, as a person does: its card. The sidebar then shows the environment's
 * pages.
 *
 * @param {object} world - The cucumber World.
 * @param {string} name - The environment's name.
 */
async function openEnvironment(world, name) {
  await openPage(world, 'home');
  const card = environmentCard(world, name);
  await shown(world, card, {
    message: `The home page lists no environment "${name}".`,
    found: async () => `the environments ${quoted(await environmentNames(world))}`,
    hint: 'name an environment as the home page shows it; an account sees only the environments its teams may use.',
  }, 'page');
  await clickLocator(world.page, await oneVisible(card), name, { world });
  await shown(world, sidebar(world).getByRole('navigation', { name, exact: true }), {
    message: `The environment "${name}" did not open: the sidebar shows none of its pages.`,
    hint: 'check that the environment is up on the home page: Then the environment "local" should be "Up"',
  }, 'page');
}

/** The environment the sidebar shows (its section named by it), or null. */
async function currentEnvironment(world) {
  const names = await sidebar(world).getByRole('navigation').evaluateAll((navs) => navs.map((n) => n.getAttribute('aria-label')));
  return names.find((n) => n && !['Main', 'Administration', 'App Delivery', 'Settings'].includes(n)) || null;
}

/**
 * The links of the sidebar a person can read, each once, groups opened.
 *
 * @param {object} world - The cucumber World.
 * @returns {Promise<string[]>}
 */
async function sidebarLinks(world) {
  return visibleTexts(sidebar(world).getByRole('link'));
}

/**
 * The link of the sidebar named so, opening the group it is in when the group is closed (as a person does, with the
 * group's "Expand" button). Null when the sidebar has no such link at all.
 *
 * @param {object} world - The cucumber World.
 * @param {string} name - The link's text.
 * @returns {Promise<import('playwright').Locator|null>}
 */
async function sidebarLink(world, name) {
  const bar = sidebar(world);
  await shown(world, bar, { message: 'The page shows no sidebar.', hint: 'sign in first: Given I am logged in as "administrator"' }, 'page');
  const links = bar.getByRole('link', { name, exact: true }).filter({ visible: true });
  if (await ifShown(links, world, async () => {})) return links.first();
  // A closed group draws its links only once it is open: open each closed group ("Expand"), as a person looking for
  // the link does, until the link shows.
  const closed = bar.locator('button[aria-label="Expand"][aria-expanded="false"], button[aria-label="Expand"]:not([aria-expanded])').filter({ visible: true });
  for (let left = await closed.count(); left > 0; left -= 1) {
    await clickLocator(world.page, closed.first(), 'Expand', { world });
    if (await ifShown(links, world, async () => {})) return links.first();
  }
  return null;
}

// ---------------------------------------------------------------------------
// Lists
// ---------------------------------------------------------------------------

/**
 * The list on the page: the region named so ("Containers"), or, with no name, the one region of the page that holds a
 * table with a search box.
 *
 * @param {object} world - The cucumber World.
 * @param {string} [name] - The list's heading.
 * @returns {Promise<import('playwright').Locator>}
 */
async function listRegion(world, name) {
  const page = world.page;
  await world.smartSettle();
  const all = page.getByRole('region').filter({ has: page.getByRole('table') }).filter({ has: page.getByRole('textbox', { name: 'Search input' }) });
  const regions = name ? all.filter({ has: page.getByRole('heading', { name, exact: true }) }) : all;
  await shown(world, regions, {
    message: name ? `The page shows no list "${name}".` : 'The page shows no list.',
    found: async () => `the lists ${quoted(await visibleTexts(all.getByRole('heading', { level: 2 })))}; ${await headings(world)}`,
    hint: 'open a list first: When I open "Containers" from the sidebar',
  }, 'page');
  const visible = regions.filter({ visible: true });
  if (!name && (await visible.count()) > 1) {
    throw failure(page, 'The page shows more than one list; the step names none.', {
      found: `the lists ${quoted(await visibleTexts(visible.getByRole('heading', { level: 2 })))}`,
      hint: 'name the list: When I search the "Images" list for "alpine"',
    });
  }
  return visible.first();
}

/** The column headers of a list's table, as a person reads them (the hidden "Filter" of a header left out). */
async function columnHeaders(region) {
  return region.getByRole('table').first().locator('thead th').evaluateAll((cells) => cells.map((c) => {
    const button = c.querySelector('button');
    const text = button ? (button.innerText || button.textContent) : (c.innerText || c.textContent);
    return String(text || '').replace(/\s+/g, ' ').trim();
  }));
}

/**
 * The rows of a list's table as a person reads them: one object per row, keyed by the column headers. A table that
 * says it holds nothing ("No items available.") gives no rows.
 *
 * @param {import('playwright').Locator} region - The list.
 * @returns {Promise<Array<{cells: object, values: string[], text: string}>>}
 */
async function listRows(region) {
  const headers = await columnHeaders(region);
  const rows = await readRows(region.getByRole('table').first(), { by: 'header' });
  return rows
    .filter((r) => r.values.length > 1)
    .map((r) => {
      const cells = {};
      headers.forEach((name, i) => { if (name) cells[name] = clean(r.values[i]); });
      // The row's name is in its first column with a header (the column of the check box has none).
      const first = headers.findIndex((name) => name);
      return { cells, values: r.values.map(clean), text: clean(r.text), name: first >= 0 ? clean(r.values[first]) : '' };
    });
}

/** The name of a row: the cell of its first column with a header. */
function rowName(row) {
  return row.name || '';
}

/**
 * Is the row named so? Its name cell reads the name whole, or the name and then a badge the app draws beside it
 * ("webship-data Unused").
 */
function isNamed(row, name) {
  const cell = rowName(row);
  return cell === name || cell.startsWith(`${name} `);
}

/** A regular expression that matches a name cell: the name whole, or the name and then a badge. */
function nameCell(name) {
  return new RegExp(`^\\s*${escape(String(name).trim())}(\\s|$)`);
}

/**
 * The row of a list whose name (its first cell with a text) is the one given, whole, read again until it shows.
 *
 * @param {object} world - The cucumber World.
 * @param {import('playwright').Locator} region - The list.
 * @param {string} name - The row's name, such as a container's.
 * @returns {Promise<import('playwright').Locator>}
 */
async function rowNamed(world, region, name) {
  const rows = region.getByRole('table').first().locator('tbody tr')
    .filter({ has: world.page.locator('td').filter({ hasText: wholeText(name) }).or(world.page.getByRole('link', { name, exact: true })) });
  await shown(world, rows, {
    message: `The list has no row "${name}".`,
    found: async () => `the rows ${quoted((await listRows(region)).map(rowName))}`,
    hint: 'name a row as its first column shows it, whole; the search box may hide it: When I search the list for ""',
  }, 'step');
  return oneVisible(rows);
}

// ---------------------------------------------------------------------------
// Notices and details
// ---------------------------------------------------------------------------

/** The notices the page shows now: [{ title, message, kind }]. */
async function notices(world) {
  return world.page.locator(sel(world, 'notice')).evaluateAll((els, names) => els
    .filter((e) => e.getClientRects().length > 0)
    .map((e) => {
      const read = (s) => { const n = e.querySelector(s); return n ? (n.textContent || '').replace(/\s+/g, ' ').trim() : ''; };
      const kind = (String(e.className).match(/toast-(success|error|warning|info)/) || [])[1] || 'info';
      return { title: read(names.title), message: read(names.message), kind };
    }), { title: sel(world, 'notice title'), message: sel(world, 'notice message') });
}

/**
 * The value of a row of the details tables of a page ("Status" in "Container status"): the cell beside the cell that
 * reads the name.
 *
 * @param {object} world - The cucumber World.
 * @param {string} label - The name in the first cell.
 * @returns {Promise<string|null>} The value, or null when no row reads so.
 */
async function detailValue(world, label) {
  return world.page.getByRole('region').locator('table tr').evaluateAll((rows, name) => {
    for (const row of rows) {
      if (!row.getClientRects().length) continue;
      const cells = row.querySelectorAll(':scope > td, :scope > th');
      if (cells.length >= 2 && (cells[0].textContent || '').replace(/\s+/g, ' ').trim() === name) {
        return (cells[1].innerText || cells[1].textContent || '').replace(/\s+/g, ' ').trim();
      }
    }
    return null;
  }, label);
}

/** The names of the details rows of the page, for a message. */
async function detailNames(world) {
  return world.page.getByRole('region').locator('table tr').evaluateAll((rows) => [...new Set(rows
    .filter((r) => r.getClientRects().length && r.querySelectorAll(':scope > td').length >= 2)
    .map((r) => (r.querySelector(':scope > td').textContent || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean))]);
}

// ---------------------------------------------------------------------------
// The app's own API, for the steps that put the site back as it was
// ---------------------------------------------------------------------------

/** The kinds of things a scenario makes, the API path that lists them and how each is named and removed. */
const KINDS = {
  container: { list: (e) => `/endpoints/${e}/docker/containers/json?all=1`, name: (x) => (x.Names || []).map((n) => n.replace(/^\//, '')), remove: (e, x) => `/endpoints/${e}/docker/containers/${x.Id}?force=1&v=1` },
  volume: { list: (e) => `/endpoints/${e}/docker/volumes`, items: (d) => d.Volumes || [], name: (x) => [x.Name], remove: (e, x) => `/endpoints/${e}/docker/volumes/${encodeURIComponent(x.Name)}?force=1` },
  network: { list: (e) => `/endpoints/${e}/docker/networks`, name: (x) => [x.Name], remove: (e, x) => `/endpoints/${e}/docker/networks/${x.Id}` },
  image: { list: (e) => `/endpoints/${e}/docker/images/json`, name: (x) => x.RepoTags || [], remove: (e, x, n) => `/endpoints/${e}/docker/images/${encodeURIComponent(n)}` },
  stack: { list: () => '/stacks', name: (x) => [x.Name], remove: (e, x) => `/stacks/${x.Id}?endpointId=${e}` },
  team: { list: () => '/teams', name: (x) => [x.Name], remove: (e, x) => `/teams/${x.Id}` },
};

/** The API sessions of this run, by account handle: a token each, so a run signs in once per account. */
const tokens = new Map();

/**
 * Calls the app's API as an account of worldParameters.users (its own session, not the browser's).
 *
 * @param {object} world - The cucumber World.
 * @param {string} method - GET, POST, PUT or DELETE.
 * @param {string} apiPath - A path under /api, such as "/teams".
 * @param {object} [data] - The JSON body.
 * @returns {Promise<{status: number, data: *}>}
 */
async function api(world, method, apiPath, data) {
  const handle = settings(world).apiUser || 'administrator';
  const url = resolveUrl(world.parameters.launchUrl, `/api${apiPath}`);
  if (!tokens.has(handle)) {
    const user = resolveUser(world, handle);
    const answer = await sendRequest(world, { method: 'POST', url: resolveUrl(world.parameters.launchUrl, '/api/auth'), headers: { 'Content-Type': 'application/json' }, data: { Username: user.username, Password: user.password } });
    if (answer.status !== 200 || !answer.data || !answer.data.jwt) {
      throw failure(world.page, `The app's API refused the sign-in of "${handle}" (status ${answer.status}).`, {
        hint: 'check the account in worldParameters.users; the steps that put the site back sign in as worldParameters.containers.apiUser (default "administrator").',
      });
    }
    tokens.set(handle, answer.data.jwt);
  }
  const answer = await sendRequest(world, { method, url, headers: { Authorization: `Bearer ${tokens.get(handle)}`, 'Content-Type': 'application/json' }, data });
  if (answer.status >= 400 && answer.status !== 404) {
    const said = answer.data && (answer.data.message || answer.data.details);
    throw failure(world.page, `The app's API refused ${method} /api${apiPath} (status ${answer.status}${said ? `, "${excerpt(said, 120)}"` : ''}).`, {
      hint: 'check that the account of worldParameters.containers.apiUser is an administrator.',
    });
  }
  return answer;
}

/**
 * The id of an environment, by name, from the app's API.
 *
 * @param {object} world - The cucumber World.
 * @param {string} name - The environment's name.
 * @returns {Promise<number>}
 */
async function environmentId(world, name) {
  const answer = await api(world, 'GET', '/endpoints');
  const list = Array.isArray(answer.data) ? answer.data : [];
  const found = list.find((e) => e.Name === name);
  if (!found) {
    throw failure(world.page, `The app has no environment "${name}".`, {
      found: `the environments ${quoted(list.map((e) => e.Name))}`,
      hint: 'set worldParameters.containers.environment (or CONTAINERS_ENVIRONMENT) to the environment the suite uses.',
    });
  }
  return found.Id;
}

/**
 * Removes a thing of a kind by name when it is there, through the app's API, and waits until the API no longer lists
 * it. True when it was there.
 *
 * @param {object} world - The cucumber World.
 * @param {string} kind - container, volume, network, image, stack or team.
 * @param {string} name - Its name.
 * @returns {Promise<boolean>}
 */
async function removeIfThere(world, kind, name) {
  const k = KINDS[kind];
  const env = await environmentId(world, defaultEnvironment(world));
  const read = async () => {
    const answer = await api(world, 'GET', k.list(env));
    const items = k.items ? k.items(answer.data || {}) : (Array.isArray(answer.data) ? answer.data : []);
    return items.find((x) => k.name(x).includes(name)) || null;
  };
  const found = await read();
  if (!found) return false;
  await api(world, 'DELETE', k.remove(env, found, name));
  await eventually(world, read, (x) => !x, {
    message: `The ${kind} "${name}" is still there after it was removed.`,
    hint: `remove it by hand once to see why: When I open "${kind[0].toUpperCase()}${kind.slice(1)}s" from the sidebar`,
  });
  return true;
}

module.exports = {
  // webship-js
  waitBudget, eventually, clickLocator, chooseOption, readRows, fillLocator, oneVisible, failure, isTimeout, excerpt,
  gotoUrl, resolveUrl, ifShown, resolveUser, setChecked, resolveAssetFile,
  // this pack
  PRESET, KINDS, mergeSelectorPreset, sel, settings, defaultEnvironment, appUrl, openPage, escape, wholeText, clean,
  quoted, visibleTexts, headings, shown, gone, userMenu, loginForm, signedInAs, sidebar, environmentCard,
  environmentNames, openEnvironment, currentEnvironment, sidebarLinks, sidebarLink, listRegion, columnHeaders, listRows,
  rowName, isNamed, nameCell, rowNamed, notices, detailValue, detailNames, api, environmentId, removeIfThere,
};
