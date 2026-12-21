/**
 * @file Signing in and out of the container-management app, and who is signed in.
 */
const { Before, Given, When, Then } = require('@cucumber/cucumber');
const h = require('./containers-helpers');

// webship-js fills the selector registry in its own Before hook, which is registered first: the preset's names are
// added after it, so the project's own names win.
Before(function () {
  h.mergeSelectorPreset(this);
});

/**
 * Opens the sign-in page from no session, fills its form and presses "Login". The form's fields are named by their
 * placeholders, which is what a person reads in them.
 *
 * @param {object} world - The cucumber World.
 * @param {string} username - The username.
 * @param {string} password - The password.
 */
async function submitSignIn(world, username, password) {
  // A new sign-in starts from no session: the app keeps its session in a cookie.
  await world.context.clearCookies();
  await h.openPage(world, 'auth');
  const form = h.loginForm(world);
  await h.shown(world, form, {
    message: 'There is no sign-in form on the sign-in page of the app.',
    found: async () => h.headings(world),
    hint: 'check launchUrl in cucumber.js: it is the address of the app.',
  }, 'page');
  await h.fillLocator(world.page, form.getByPlaceholder('Enter your username', { exact: true }), username, 'Username');
  await h.fillLocator(world.page, form.getByPlaceholder('Enter your password', { exact: true }), password, 'Password');
  await h.clickLocator(world.page, form.getByRole('button', { name: 'Login', exact: true }), 'Login', { world });
}

/** What the sign-in form says under its button (a refusal), or "". */
async function refusal(world) {
  const said = world.page.locator(h.sel(world, 'login refusal'));
  return (await h.visibleTexts(said)).join(' ');
}

/**
 * Signs in as an account of worldParameters.users and proves the session from the user menu at the top of the page,
 * which shows the account's username.
 *
 * @param {object} world - The cucumber World.
 * @param {string} handle - The handle of the account.
 */
async function signIn(world, handle) {
  const user = h.resolveUser(world, handle);
  await submitSignIn(world, user.username, user.password);
  const who = await h.signedInAs(world);
  if (!who || who !== String(user.username)) {
    const said = await refusal(world);
    throw h.failure(world.page, `The sign-in as "${handle}" did not open a session.`, {
      found: who ? `the session of "${who}"` : (said ? `the sign-in page says "${said}"` : 'neither the user menu nor a message'),
      hint: 'check the username and the password of the account in worldParameters.users, and that the build made it (ACCOUNTS_ONLY=1 .github/scripts/build-ddev-site.sh makes the accounts again).',
    });
  }
}

/**
 * Sign in through the sign-in form as an account of worldParameters.users, by its handle, and prove the session from
 * the user menu at the top of the page (it shows the username).
 *
 * Example #1: Given I log in as "administrator"
 * Example #2: When I log in as "user"
 * Example #3: And we log in as "administrator"
 * Example #4: Given log in as "user"
 * Example #5: When I log in as "administrator"
 */
When(/^(?:I |we )*log in as "([^"]*)"$/, async function (handle) {
  await signIn(this, handle);
});

/**
 * A session of an account of worldParameters.users, opened through the sign-in form, as the first step of a scenario
 * (each scenario starts with a browser of its own). The user menu proves it.
 *
 * Example #1: Given I am logged in as "administrator"
 * Example #2: Given I am logged in as "user"
 * Example #3: And we are logged in as "administrator"
 * Example #4: Given am logged in as "user"
 * Example #5: Given I am logged in as "administrator"
 */
Given(/^(?:I |we )*(?:am|are) logged in as "([^"]*)"$/, async function (handle) {
  await signIn(this, handle);
});

/**
 * Try to sign in with a username and a password a scenario gives (for the refusals): the step only fills and sends
 * the form; the next step says what the page should show.
 *
 * Example #1: When I try to log in with the username "administrator" and the password "wrong-password"
 * Example #2: When I try to log in with the username "nobody" and the password "Not-the-password-1"
 * Example #3: And we try to log in with the username "user" and the password "123"
 * Example #4: When try to log in with the username "user" and the password "not-it"
 * Example #5: When I try to log in with the username "someone" and the password "secret"
 */
When(/^(?:I |we )*try to log in with the username "([^"]*)" and the password "([^"]*)"$/, async function (username, password) {
  await submitSignIn(this, username, password);
});

/**
 * Try to sign in as an account of worldParameters.users with a password that is not its own.
 *
 * Example #1: When I try to log in as "administrator" with a wrong password
 * Example #2: When I try to log in as "user" with a wrong password
 * Example #3: And we try to log in as "administrator" with a wrong password
 * Example #4: When try to log in as "user" with a wrong password
 * Example #5: Given I try to log in as "administrator" with a wrong password
 */
When(/^(?:I |we )*try to log in as "([^"]*)" with a wrong password$/, async function (handle) {
  const user = h.resolveUser(this, handle);
  await submitSignIn(this, user.username, `${user.password}-not-it`);
});

/**
 * The sign-in form refused the sign-in with a message under its button ("Unable to login"), and no session is open.
 *
 * Example #1: Then the login should be refused with "Unable to login"
 * Example #2: And the login should be refused with "Unable to login"
 * Example #3: Then login should be refused with "Unable to login"
 * Example #4: Then the login should be refused with "Unable"
 * Example #5: Then the login should be refused with "to login"
 */
Then(/^(?:the )*login should be refused with "([^"]*)"$/, async function (message) {
  const said = this.page.locator(h.sel(this, 'login refusal')).filter({ hasText: message });
  try {
    await said.first().waitFor({ state: 'visible', timeout: h.waitBudget(this, 'step') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
    const who = await h.signedInAs(this);
    if (who) {
      throw h.failure(this.page, `The sign-in was not refused: the session of "${who}" is open.`, {
        hint: 'check the username and the password the scenario gives; a refusal needs a wrong one.',
      });
    }
    const text = await refusal(this);
    throw h.failure(this.page, `The sign-in page does not say "${message}".`, {
      found: text ? `it says "${text}"` : 'no message at all',
      hint: 'use the message as the sign-in page shows it under the Login button, letter case included.',
    });
  }
});

/**
 * Sign out through the user menu at the top of the page ("Log out"), then prove the session ended: the sign-in form
 * shows.
 *
 * Example #1: When I log out
 * Example #2: And we log out
 * Example #3: When log out
 * Example #4: Then I log out
 * Example #5: And I log out
 */
When(/^(?:I |we )*log out$/, async function () {
  const page = this.page;
  const menu = h.userMenu(this);
  await h.shown(this, menu, {
    message: 'There is no user menu to sign out from: nobody is signed in on this page.',
    hint: 'sign in first: Given I am logged in as "user"',
  }, 'page');
  await h.clickLocator(page, menu, 'the user menu', { world: this });
  await h.clickLocator(page, page.getByRole('menuitem', { name: 'Log out', exact: true }), 'Log out', { world: this });
  await h.shown(this, h.loginForm(this), {
    message: 'The session did not end: the sign-in form did not show after "Log out".',
    hint: 'check that the user menu offers "Log out".',
  }, 'page');
});

/**
 * Who is signed in, from the user menu at the top of the page: any account, or the account of a handle. "not" holds
 * when the page shows the sign-in form or another account.
 *
 * Example #1: Then I should be logged in as "administrator"
 * Example #2: Then I should not be logged in
 * Example #3: And we should be logged in as "user"
 * Example #4: Then I should be logged in
 * Example #5: Then I should not be logged in as "user"
 */
Then(/^(?:I |we )*should( not)* be logged in(?: as "([^"]*)")?$/, async function (not, handle) {
  const who = await h.signedInAs(this);
  const wanted = handle ? String(h.resolveUser(this, handle).username) : null;
  const holds = wanted ? who === wanted : !!who;
  if (holds === !!not) {
    throw h.failure(this.page, not
      ? `A session is open${handle ? ` as "${handle}"` : ''}, and it should not be.`
      : `No session is open${handle ? ` as "${handle}"` : ''}.`, {
      found: who ? `the user menu shows "${who}"` : 'the sign-in form',
      hint: not ? 'sign out first: When I log out' : `sign in first: Given I am logged in as "${handle || 'administrator'}"`,
    });
  }
});
