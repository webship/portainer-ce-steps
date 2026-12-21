/**
 * @file The lists of the app (containers, images, volumes, networks, stacks, users, teams): the search box, the rows,
 * the check box of a row and the buttons above the list that act on the rows checked.
 *
 * A step names its list by its heading ("the "Images" list"), or names none on a page with one list.
 */
const { When, Then } = require('@cucumber/cucumber');
const h = require('./containers-helpers');

/**
 * Type a text into the search box of a list (an empty text clears it); the list shows the rows that hold it.
 *
 * Example #1: When I search the list for "webship"
 * Example #2: When I search the "Images" list for "alpine"
 * Example #3: And we search the "Containers" list for "webship-web"
 * Example #4: When search the list for ""
 * Example #5: When I search the "Volumes" list for "webship-data"
 */
When(/^(?:I |we )*search (?:the )*(?:"([^"]*)" )*list for "([^"]*)"$/, async function (list, text) {
  const region = await h.listRegion(this, list);
  await h.fillLocator(this.page, region.getByRole('textbox', { name: 'Search input', exact: true }), text, 'Search');
  await this.smartSettle();
});

/**
 * A list has a row of a name (its first column, whole), or has none; the list is read again until it holds, so a row
 * an action adds or removes is waited for.
 *
 * Example #1: Then the "Containers" list should have a row "webship-web"
 * Example #2: Then the list should not have a row "webship-test-web"
 * Example #3: And the "Volumes" list should have a row "webship-data"
 * Example #4: Then list should have a row "webship-net"
 * Example #5: Then the "Teams" list should not have a row "webship-test-team"
 */
Then(/^(?:the )*(?:"([^"]*)" )*list should( not)* have a row "([^"]*)"$/, async function (list, not, name) {
  const region = await h.listRegion(this, list);
  await h.eventually(this, () => h.listRows(region), (rows) => rows.some((r) => h.isNamed(r, name)) !== !!not, {
    message: not ? `The list has a row "${name}".` : `The list has no row "${name}".`,
    found: (rows) => `the rows ${h.quoted(rows.map(h.rowName))}`,
    hint: not ? 'a row goes once the app has removed what it shows; check the notice of the action.' : 'name a row as its first column shows it, whole; the search box may hide it: When I search the list for ""',
  });
});

/**
 * A list has a row that shows each value of the table in the column of that name (the cell holds the value), or has
 * none; the list is read again until it holds.
 *
 * Example #1: Then the "Containers" list should have a row with:
 *               | Name  | webship-web |
 *               | State | running     |
 * Example #2: Then the list should not have a row with:
 *               | Name  | webship-web |
 *               | State | exited      |
 * Example #3: And the "Networks" list should have a row with:
 *               | Name   | webship-net |
 *               | Driver | bridge      |
 * Example #4: Then list should have a row with:
 *               | Name | Operators |
 * Example #5: Then the "Users" list should have a row with:
 *               | Name | user |
 *               | Role | user |
 */
Then(/^(?:the )*(?:"([^"]*)" )*list should( not)* have a row with:$/, async function (list, not, table) {
  const wanted = table.raw().map(([column, value]) => [h.clean(column), h.clean(value)]);
  const region = await h.listRegion(this, list);
  const headers = await h.columnHeaders(region);
  const unknown = wanted.filter(([column]) => !headers.includes(column));
  if (unknown.length) {
    throw h.failure(this.page, `The list has no column ${h.quoted(unknown.map(([c]) => c))}.`, {
      found: `the columns ${h.quoted(headers.filter(Boolean))}`,
      hint: 'name a column as its header shows it, letter case included.',
    });
  }
  const fits = (row) => wanted.every(([column, value]) => (row.cells[column] || '').includes(value));
  const said = wanted.map(([c, v]) => `${c} "${v}"`).join(', ');
  await h.eventually(this, () => h.listRows(region), (rows) => rows.some(fits) !== !!not, {
    message: not ? `The list has a row with ${said}.` : `The list has no row with ${said}.`,
    found: (rows) => `the rows ${h.quoted(rows.map((r) => wanted.map(([c]) => `${c}: ${r.cells[c]}`).join(', ')))}`,
    hint: 'check the values against the list; a value is a part of its cell, letter case included.',
  });
});

/**
 * A column of a row of a list shows a text ("running", "exited"); the list is read again until it does, so a state an
 * action changes is waited for.
 *
 * Example #1: Then the row "webship-web" should show "running" in the "State" column
 * Example #2: Then the row "webship-test-web" should show "exited" in the "State" column
 * Example #3: And the row "webship-data" should show "local" in the "Driver" column
 * Example #4: Then row "webship-web" should not show "exited" in the "State" column
 * Example #5: Then the row "user" should show "user" in the "Role" column
 */
Then(/^(?:the )*row "([^"]*)" should( not)* show "([^"]*)" in the "([^"]*)" column$/, async function (name, not, text, column) {
  const region = await h.listRegion(this);
  const headers = await h.columnHeaders(region);
  if (!headers.includes(column)) {
    throw h.failure(this.page, `The list has no column "${column}".`, {
      found: `the columns ${h.quoted(headers.filter(Boolean))}`,
      hint: 'name a column as its header shows it, letter case included.',
    });
  }
  await h.rowNamed(this, region, name);
  const read = async () => (await h.listRows(region)).find((r) => h.isNamed(r, name));
  await h.eventually(this, read, (row) => !!row && (row.cells[column] || '').includes(text) !== !!not, {
    message: not ? `The row "${name}" shows "${text}" in the "${column}" column.` : `The row "${name}" does not show "${text}" in the "${column}" column.`,
    found: (row) => (row ? `it shows "${row.cells[column]}"` : 'the row is gone'),
    hint: 'the list shows the state the app last read; refresh it with the page\'s "Refresh page" button if it does not follow.',
  });
});

/**
 * Check (or uncheck) the check box of a row of the list, by the row's name, so that a button above the list acts on
 * it.
 *
 * Example #1: When I select the row "webship-test-web"
 * Example #2: When I unselect the row "webship-test-web"
 * Example #3: And we select the row "webship-test-data"
 * Example #4: When select the row "webship-test-team"
 * Example #5: When I select the row "webship-test-net"
 */
When(/^(?:I |we )*(select|unselect) the row "([^"]*)"$/, async function (how, name) {
  const region = await h.listRegion(this);
  const row = await h.rowNamed(this, region, name);
  const box = row.getByRole('checkbox', { name: 'Select row', exact: true });
  if (await box.isDisabled()) {
    throw h.failure(this.page, `The row "${name}" cannot be selected: its check box is turned off.`, {
      hint: 'the app keeps some rows from being changed (a network of the engine itself, the signed-in account).',
    });
  }
  await h.setChecked(box, how === 'select', { timeout: h.waitBudget(this, 'lookup') });
});

/**
 * Press a button above a list ("Stop", "Remove", "Add container"), the one of the list's own toolbar; the buttons
 * that act on rows act on the rows checked. A confirmation the app asks for follows in a dialog.
 *
 * Example #1: When I press "Stop" above the list
 * Example #2: When I press "Remove" above the "Volumes" list
 * Example #3: And we press "Start" above the "Containers" list
 * Example #4: When press "Add volume" above the list
 * Example #5: When I press "Remove" above the list
 */
When(/^(?:I |we )*press "([^"]*)" above (?:the )*(?:"([^"]*)" )*list$/, async function (name, list) {
  const region = await h.listRegion(this, list);
  const target = region.getByRole('button', { name, exact: true }).or(region.getByRole('link', { name, exact: true }))
    .filter({ visible: true });
  if (!(await h.ifShown(target, this, async () => {}))) {
    const offered = await h.visibleTexts(region.locator('button, a').filter({ hasNot: this.page.locator('table') }));
    throw h.failure(this.page, `The list offers no button "${name}".`, {
      found: `the buttons ${h.quoted(offered.filter((t) => t.length < 40))}`,
      hint: 'name a button as it reads above the list, letter case included.',
    });
  }
  // A button that acts on rows is turned off until a row is checked: the click says so when it stays off.
  await h.clickLocator(this.page, target.first(), name, { world: this, hint: 'check a row first: When I select the row "…"' });
});

/**
 * Open the page of a row of the list by the link of its name.
 *
 * Example #1: When I open the row "webship-web"
 * Example #2: When I open the row "webship-data"
 * Example #3: And we open the row "webship-net"
 * Example #4: When open the row "Operators"
 * Example #5: When I open the row "webship-test-stack"
 */
When(/^(?:I |we )*open the row "([^"]*)"$/, async function (name) {
  const region = await h.listRegion(this);
  const row = await h.rowNamed(this, region, name);
  await h.clickLocator(this.page, row.getByRole('link').filter({ hasText: h.nameCell(name) }).first(), name, { world: this });
});

/**
 * A list shows so many rows (those of its current page and search); the list is read again until it does.
 *
 * Example #1: Then the "Containers" list should show 2 rows
 * Example #2: Then the list should show 1 row
 * Example #3: And the "Teams" list should show 1 row
 * Example #4: Then list should show 0 rows
 * Example #5: Then the "Users" list should not show 3 rows
 */
Then(/^(?:the )*(?:"([^"]*)" )*list should( not)* show (\d+) rows?$/, async function (list, not, count) {
  const region = await h.listRegion(this, list);
  await h.eventually(this, () => h.listRows(region), (rows) => (rows.length === Number(count)) !== !!not, {
    message: not ? `The list shows ${count} rows.` : `The list does not show ${count} rows.`,
    found: (rows) => `${rows.length} rows: ${h.quoted(rows.map(h.rowName))}`,
    hint: 'the search box and the page size narrow a list: When I search the list for ""',
  });
});
