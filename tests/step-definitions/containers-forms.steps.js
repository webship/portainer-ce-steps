/**
 * @file The forms of the app that the built-in form steps do not reach (a box that offers a list of choices, a
 * switch, the file of a stack), and the steps that say what the environment holds through the app's own API, and put
 * it back as it was.
 */
const { Given, When, Then } = require('@cucumber/cucumber');
const h = require('./containers-helpers');

/**
 * Type into a box that offers a list of choices (an image, a registry, a team) and pick the choice that reads so.
 * The box is found by its label.
 *
 * Example #1: When I choose "alpine:3.21" in the "Image" field
 * Example #2: When I choose "webship-test-team" in the "Add to team(s)" field
 * Example #3: And we choose "user" in the "Select team leader(s)" field
 * Example #4: When choose "Operators" in the "Add to team(s)" field
 * Example #5: When I choose "webship-idle:1.0" in the "Image" field
 */
When(/^(?:I |we )*choose "([^"]*)" in the "([^"]*)" field$/, async function (value, label) {
  const page = this.page;
  const box = page.getByRole('combobox', { name: label, exact: true }).filter({ visible: true });
  await h.shown(this, box, {
    message: `The form has no field "${label}" that offers choices.`,
    found: async () => `the fields that offer choices ${h.quoted(await box.page().getByRole('combobox').filter({ visible: true }).evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') || (e.labels && e.labels[0] ? e.labels[0].textContent : e.id))))}`,
    hint: 'name the field by its label, as the form shows it; a plain list is chosen with: When I select "…" from "…"',
  });
  await h.chooseOption(page, await h.oneVisible(box), value, {
    world: this, name: label, hint: `use a choice as the list of "${label}" shows it, letter case included.`,
  });
});

/**
 * Turn a switch of a form on or off, by its label ("Always pull the image", "Auto remove"); the switch is clicked as
 * a person does, on its slider.
 *
 * Example #1: When I turn off the "Always pull the image" switch
 * Example #2: When I turn on the "Auto remove" switch
 * Example #3: And we turn off the "Enable access control" switch
 * Example #4: When turn on the "Automatically remove non-persistent volumes" switch
 * Example #5: When I turn on the "Administrator" switch
 */
When(/^(?:I |we )*turn (on|off) the "([^"]*)" switch$/, async function (how, label_) {
  const box = this.page.getByRole('checkbox', { name: label_, exact: true });
  // The box itself is drawn under its slider: the label beside it is what shows, and what a person clicks.
  const label = this.page.locator('label').filter({ hasText: h.wholeText(label_) }).filter({ visible: true });
  await h.shown(this, label, {
    message: `The page has no switch "${label_}".`,
    found: async () => `the switches ${h.quoted(await this.page.getByRole('checkbox').evaluateAll((els) => els.map((e) => (e.labels && e.labels[0] ? e.labels[0].textContent : e.getAttribute('aria-label') || '').trim()).filter(Boolean)))}`,
    hint: 'name the switch by its label, as the page shows it, letter case included.',
  });
  const wanted = how === 'on';
  // webship-js's setChecked clicks the label only when the label tied to the box (for=) holds the slider; here the
  // slider is in a second label that wraps the box, so it is clicked through the text label, as a person does
  // (webship/webship-js#793).
  if ((await box.first().isChecked()) !== wanted) {
    await h.clickLocator(this.page, label, label_, { world: this });
  }
  await h.eventually(this, () => box.first().isChecked(), (now) => now === wanted, {
    message: `The switch "${label_}" did not turn ${how}.`,
    found: (now) => `it is ${now ? 'on' : 'off'}`,
    hint: 'the switch may be turned off for this account or this form; check it by hand once.',
  });
});

/**
 * Send a form with its button, found by the name a person reads on it ("Create the network", "Deploy the container").
 * A button the form keeps turned off until it is filled in is waited for, and the failure says so. The built-in
 * `I press` reads the hidden text a button keeps for its spinner too, so it misses some of these
 * (webship/webship-js#794).
 *
 * Example #1: When I submit the form with "Create the network"
 * Example #2: When I submit the form with "Deploy the container"
 * Example #3: And we submit the form with "Create the volume"
 * Example #4: When submit the form with "Create team"
 * Example #5: When I submit the form with "Deploy the stack"
 */
When(/^(?:I |we )*submit the form with "([^"]*)"$/, async function (name) {
  const button = this.page.getByRole('button', { name, exact: true });
  await h.shown(this, button, {
    message: `The page has no button "${name}".`,
    found: async () => `the buttons ${h.quoted((await h.visibleTexts(this.page.getByRole('button'))).filter((t) => t.length < 40))}`,
    hint: 'name the button as it reads, letter case included.',
  });
  await h.clickLocator(this.page, await h.oneVisible(button), name, { world: this, hint: 'the form keeps its button turned off until each field it needs is filled in.' });
});

/**
 * Pick one of the choices a form draws as cards (a radio button under each card: "Web editor", "Upload",
 * "Repository"), by the card's name, as a person clicks the card.
 *
 * Example #1: When I pick the "Upload" choice
 * Example #2: When I pick the "Web editor" choice
 * Example #3: And we pick the "Restricted" choice
 * Example #4: When pick the "Administrators" choice
 * Example #5: When I pick the "Repository" choice
 */
When(/^(?:I |we )*pick the "([^"]*)" choice$/, async function (name) {
  const radio = this.page.getByRole('radio', { name, exact: true });
  try {
    await radio.first().waitFor({ state: 'attached', timeout: h.waitBudget(this, 'lookup') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
    throw h.failure(this.page, `The form offers no choice "${name}".`, {
      found: `the choices ${h.quoted(await this.page.getByRole('radio').evaluateAll((els) => els.map((r) => r.getAttribute('aria-label') || (r.labels && r.labels[0] ? r.labels[0].innerText.split('\n')[0] : r.value)).filter(Boolean)))}`,
      hint: 'name the choice as its card reads, letter case included.',
    });
  }
  // The built-in "select radio button" checks the box itself, which the card draws over (webship/webship-js#795);
  // setChecked clicks the card, as a person does.
  await h.setChecked(radio.first(), true, { timeout: h.waitBudget(this, 'lookup') });
});

/**
 * Upload a compose file for a new stack (the "Upload" build method): a file of the project's tests/assets/, its root,
 * or this pack's. The form then shows the file's name.
 *
 * Example #1: When I upload the compose file "compose.yml"
 * Example #2: When I upload the compose file "stack/compose.yml"
 * Example #3: And we upload the compose file "compose.yml"
 * Example #4: When upload the compose file "idle-stack.yml"
 * Example #5: When I upload the compose file "compose.yaml"
 */
When(/^(?:I |we )*upload the compose file "([^"]*)"$/, async function (name) {
  const file = h.resolveAssetFile(this, name);
  const input = this.page.locator(h.sel(this, 'compose file input'));
  try {
    await input.first().waitFor({ state: 'attached', timeout: h.waitBudget(this, 'lookup') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
    throw h.failure(this.page, 'The form offers no compose file to upload.', {
      hint: 'choose the build method first: When I pick the "Upload" choice',
    });
  }
  await input.first().setInputFiles(file);
  const base = name.split('/').pop();
  await h.shown(this, this.page.getByText(base, { exact: true }), {
    message: `The form does not show the file "${base}" after the upload.`,
    hint: 'check that the file is a compose file of tests/assets/.',
  }, 'step');
});

/**
 * Remove a thing of the environment (of worldParameters.containers.environment) when it is there, through the app's
 * own API, as the account of worldParameters.containers.apiUser ("administrator"): the way a scenario starts from a
 * known state and puts back what it made, even after a run that stopped half-way. A thing that is not there is fine.
 *
 * Example #1: Given there is no container "webship-test-web"
 * Example #2: Given there is no volume "webship-test-data"
 * Example #3: And there is no network "webship-test-net"
 * Example #4: Given there is no stack "webship-test-stack"
 * Example #5: Then there is no team "webship-test-team"
 */
Given(/^there is no (container|volume|network|image|stack|team) "([^"]*)"$/, async function (kind, name) {
  await h.removeIfThere(this, kind, name);
});

/**
 * The app's own API lists a thing of the environment (or of the app, for a stack or a team) by name, or does not;
 * read again until it holds, so what an action makes or removes is waited for.
 *
 * Example #1: Then the container "webship-test-web" should exist
 * Example #2: Then the volume "webship-test-data" should not exist
 * Example #3: And the network "webship-net" should exist
 * Example #4: Then the stack "webship-test-stack" should exist
 * Example #5: Then the team "webship-test-team" should not exist
 */
Then(/^the (container|volume|network|image|stack|team) "([^"]*)" should( not)* exist$/, async function (kind, name, not) {
  const k = h.KINDS[kind];
  const env = await h.environmentId(this, h.defaultEnvironment(this));
  const read = async () => {
    const answer = await h.api(this, 'GET', k.list(env));
    const items = k.items ? k.items(answer.data || {}) : (Array.isArray(answer.data) ? answer.data : []);
    return items.flatMap((x) => k.name(x));
  };
  await h.eventually(this, read, (names) => names.includes(name) !== !!not, {
    message: not ? `The ${kind} "${name}" exists.` : `There is no ${kind} "${name}".`,
    found: (names) => `the ${kind}s ${h.quoted(names)}`,
    hint: not ? `remove it first: Given there is no ${kind} "${name}"` : 'check the notice of the action that should have made it.',
  });
});
