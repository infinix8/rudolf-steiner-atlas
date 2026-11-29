import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';

const runtimeModules = process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const {chromium} = await (runtimeModules
  ? createRequire(resolve(runtimeModules, 'entry.cjs'))('playwright')
  : import('playwright'));
const root = process.env.ATLAS_URL || 'http://127.0.0.1:8000';
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.ATLAS_CHROMIUM_PATH || undefined,
});
const errors = [];

try {
  const page = await browser.newPage({viewport: {width: 1380, height: 900}});
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400 && /\/living-tree/.test(response.url())) errors.push(response.url());
  });
  await page.goto(root + '/');
  await page.getByRole('link', {name: 'The Living Tree', exact: true}).click();
  await page.getByRole('heading', {name: 'The Living Tree', exact: true}).waitFor();
  await page.goto(root + '/atlas/planetary-tree.html');
  await page.getByRole('link', {name: 'Living Tree relationships'}).click();
  await page.getByRole('heading', {name: 'Tiphareth', exact: true}).waitFor();
  assert.equal(await page.locator('#tree-account').getAttribute('data-tradition'), 'comparative');
  await page.getByRole('link', {name: 'Sun', exact: true}).last().click();
  await page.getByRole('heading', {name: 'Sun', exact: true}).waitFor();
  await page.getByRole('button', {name: 'Spiritual heart germ', exact: true}).click();
  assert.match(await page.locator('#tree-account').innerText(), /Second Hierarchy/);
  await page.locator('#tree-account').getByRole('link', {name: 'Heart and circulation', exact: true}).click();
  await page.getByRole('heading', {name: 'Heart and circulation'}).waitFor();
  await page.getByRole('button', {name: 'Solar image of circulation'}).click();
  assert.match(await page.locator('#tree-account a').first().getAttribute('href'), /GA128/);
  await page.locator('#tree-account').getByRole('link', {name: 'Sun', exact: true}).click();
  await page.getByRole('button', {name: 'Spiritual heart germ'}).click();
  await page.locator('#tree-account').getByRole('link', {name: /Kyriotetes/}).click();
  await page.getByRole('button', {name: 'Bodily disposition and life'}).click();
  await page.locator('#tree-account').getByRole('link', {name: 'Old Saturn', exact: true}).click();
  await page.getByRole('button', {name: 'Offering and warmth'}).click();
  let passage = await page.locator('#tree-account').innerText();
  assert.match(passage, /Cherubim/);
  assert.match(passage, /outwardly as warmth/);
  assert.doesNotMatch(passage, /life body/);
  await page.locator('#tree-account').getByRole('link', {name: /Thrones/}).click();
  await page.getByRole('button', {name: 'World-system purpose'}).focus();
  await page.keyboard.press('Enter');
  passage = await page.locator('#tree-account').innerText();
  assert.match(passage, /Divine Trinity/);
  assert.match(passage, /GA 110/);
  assert.doesNotMatch(passage, /GA 132/);
  await page.getByLabel('Find a concept or source').fill('1909-04-14');
  assert.equal(await page.locator('#tree-concepts a').count(), 4);
  await page.getByLabel('Find a concept or source').fill('LT-R47');
  assert.equal(await page.locator('#tree-concepts a').count(), 2);
  await page.getByLabel('Find a concept or source').fill('Tiferet');
  assert.equal(await page.locator('#tree-concepts a').count(), 1);
  await page.getByRole('link', {name: 'Tiphareth', exact: true}).click();
  await page.getByLabel('View', {exact: true}).selectOption('steiner');
  await page.getByRole('heading', {name: /Thrones/}).waitFor();
  assert.equal(await page.getByRole('link', {name: 'Tiphareth', exact: true}).count(), 0);
  await page.getByLabel('Evidence', {exact: true}).selectOption('C');
  await page.getByText('No source accounts match the current evidence filter.').waitFor();

  await page.goto(root + '/atlas/agency.html');
  await page.getByRole('link', {name: /compare the hierarchies and their human stages/i}).click();
  await page.locator('#tree-account').getByRole('heading', {name: 'The four human stages'}).waitFor();
  const conceptNav = page.locator('#tree-concepts');
  for (const label of ['First Hierarchy', 'Second Hierarchy', 'Third Hierarchy']) {
    assert.equal(await conceptNav.getByRole('heading', {name: label, exact: true}).count(), 1);
  }
  const stageRows = await page.locator('#tree-account .tree-step p').allTextContents();
  assert.deepEqual(stageRows.map((row) => row.split(' · ')[0]), ['Old Saturn', 'Old Sun', 'Old Moon', 'Earth']);
  await page.locator('#tree-account').getByRole('link', {name: /Archangeloi/}).click();
  assert.equal(new URL(page.url()).searchParams.get('account'), 'human-stages');
  assert.match(await page.locator('#tree-account .tree-step-selected').innerText(), /Old Sun/);
  await page.getByRole('button', {name: 'Epoch, community and individual'}).click();
  assert.equal(new URL(page.url()).searchParams.get('account'), 'cultural-scales');
  await page.reload();
  await page.locator('#tree-account').getByRole('heading', {name: 'Epoch, community and individual'}).waitFor();
  await page.locator('#tree-account').getByRole('link', {name: 'Developing humanity', exact: true}).click();
  await page.getByRole('button', {name: 'The work of the human I'}).click();
  assert.match(await page.locator('#tree-account').innerText(), /conscious self-work/);
  assert.equal(await page.locator('#tree-account').getByRole('link', {name: /Occult Science, Chapter II/}).count(), 1);

  await page.goto(root + '/atlas/living-cosmos.html?view=hierarchies&node=exusiai');
  await page.getByRole('link', {name: /Compare the source accounts/}).click();
  await page.getByRole('heading', {name: 'Exusiai · Spirits of Form', exact: true}).waitFor();
  await page.locator('#tree-account').getByRole('heading', {name: 'Planetary activity'}).waitFor();
  assert.equal(await page.locator('#tree-account .tree-step').count(), 6);
  await page.getByRole('button', {name: 'Feeling and the emergence of the I'}).click();
  assert.match(await page.locator('#tree-account .tree-step-selected').innerText(), /consciousness soul has matured/);

  await page.goto(root + '/atlas/living-cosmos.html');
  await page.getByRole('link', {name: 'Between lives', exact: true}).click();
  await page.getByRole('heading', {name: 'The GA 227 itinerary'}).waitFor();
  const stages = page.getByRole('navigation', {name: 'Itinerary stages', exact: true});
  const selectedStage = page.locator('#journey-stage');
  assert.equal(await stages.getByRole('link').count(), 8);
  await stages.getByRole('link', {name: 'Jupiter and Saturn influences'}).click();
  await selectedStage.getByRole('heading', {name: 'Jupiter and Saturn influences'}).waitFor();
  assert.match(await selectedStage.innerText(), /places full entry into the Jupiter and Saturn regions later/);
  assert.equal(await selectedStage.getByRole('link', {name: /GA 227 · 1923-08-28/}).count(), 1);
  await page.getByRole('link', {name: 'Compare the outer passages in GA 231'}).click();
  await selectedStage.getByRole('heading', {name: 'Jupiter', exact: true}).waitFor();
  assert.equal(new URL(page.url()).searchParams.get('step'), 'jupiter-outward');
  assert.equal(await stages.getByRole('link').count(), 13);
  assert.doesNotMatch(await selectedStage.innerText(), /planetoid|GA 227/);
  await stages.getByRole('link', {name: 'Saturn and Jupiter on return'}).click();
  assert.equal(await selectedStage.locator('.tree-step').count(), 2);
  assert.match(await selectedStage.innerText(), /earthly remembering/);
  await stages.getByRole('link', {name: 'Sun on return', exact: true}).click();
  await selectedStage.getByRole('link', {name: 'Heart and circulation', exact: true}).click();
  await page.locator('#tree-account').getByRole('link', {name: 'GA 231 · Sun on return', exact: true}).click();
  await selectedStage.getByRole('heading', {name: 'Sun on return', exact: true}).waitFor();

  await page.goto(root + '/');
  await page.locator('#journeys').getByRole('link', {name: /Between lives/}).click();
  await page.getByRole('heading', {name: 'Jupiter and Saturn between lives', exact: true}).waitFor();
  const ga227 = page.getByRole('article', {name: 'GA 227', exact: true});
  const ga231 = page.getByRole('article', {name: 'GA 231', exact: true});
  assert.match(await ga227.innerText(), /reception through the minor planets/);
  assert.equal(await ga227.getByRole('link', {name: /GA 227 · 1923-08-28/}).count(), 1);
  assert.equal(await ga231.getByRole('heading', {name: 'Jupiter', exact: true}).count(), 1);
  assert.equal(await ga231.getByRole('heading', {name: 'Saturn', exact: true}).count(), 1);
  assert.equal(await ga231.getByRole('link', {name: /GA 231 · 1923-11-17/}).count(), 1);
  assert.doesNotMatch(await ga231.innerText(), /minor planets|planetoid/);
  await ga231.getByRole('link', {name: 'Open stage · Saturn', exact: true}).click();
  await selectedStage.getByRole('heading', {name: 'Saturn', exact: true}).waitFor();
  assert.equal(new URL(page.url()).searchParams.get('step'), 'saturn-outward');
  await page.getByRole('link', {name: 'Compare accounts', exact: true}).click();
  await page.getByRole('heading', {name: 'Jupiter and Saturn between lives', exact: true}).waitFor();

  await page.goto(root + '/atlas/living-cosmos.html?view=human&node=etheric');
  await page.getByRole('link', {name: /Compare the source accounts/}).click();
  await page.getByRole('heading', {name: 'Etheric body', exact: true}).waitFor();
  await page.getByRole('link', {name: 'Human constitution guide', exact: true}).click();
  const constitution = page.getByRole('region', {name: 'Human constitution', exact: true});
  const models = constitution.getByRole('navigation', {name: 'Constitution outlines'});
  await constitution.getByRole('heading', {name: 'The nine members in GA 9'}).waitFor();
  assert.equal(await constitution.locator('.constitution-entries li').count(), 9);
  assert.deepEqual(await constitution.locator('.constitution-group h3').allTextContents(), ['Body', 'Soul', 'Spirit']);
  assert.equal(await constitution.getByRole('link', {name: /GA 9 · Theosophy/}).getAttribute('href'),
    'https://rsarchive.org/Books/GA009/English/SOL/GA009_c01.html');
  await models.getByRole('link', {name: 'GA 9 · Seven parts'}).click();
  await constitution.getByRole('heading', {name: 'The seven parts in GA 9'}).waitFor();
  assert.equal(await constitution.locator('.constitution-entries li').count(), 7);
  assert.equal(await constitution.locator('.constitution-shared-entry').count(), 2);
  await constitution.getByRole('link', {name: 'Soul body', exact: true}).click();
  await page.locator('#tree-account').getByRole('link', {name: /GA 9 ·/}).waitFor();
  assert.equal(new URL(page.url()).searchParams.get('account'), 'ga9-constitution');
  await page.getByRole('link', {name: 'Human constitution guide', exact: true}).click();
  await constitution.getByRole('heading', {name: 'The seven parts in GA 9'}).waitFor();
  await models.getByRole('link', {name: 'GA 13 · Four members'}).click();
  await constitution.getByRole('heading', {name: 'The four-member outline in GA 13'}).waitFor();
  assert.deepEqual(await constitution.locator('.constitution-entries a').allTextContents(),
    ['Physical body', 'Etheric body', 'Astral body', 'Human “I”']);
  await models.getByRole('link', {name: 'GA 13 · Seven members'}).click();
  await constitution.getByRole('heading', {name: 'The seven members in GA 13'}).waitFor();
  assert.equal(await constitution.locator('.constitution-entries li').count(), 7);
  assert.match(await constitution.innerText(), /insofar as it participates in the I/);
  assert.equal(await models.locator('[aria-current="page"]').textContent(), 'GA 13 · Seven members');

  const mobile = await browser.newPage({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
  mobile.on('pageerror', (error) => errors.push(error.message));
  await mobile.goto(root + '/atlas/living-cosmos.html?view=human&node=heart');
  await mobile.getByRole('link', {name: /Compare the source accounts/}).click();
  await mobile.getByRole('heading', {name: 'Heart and circulation'}).waitFor();
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.equal(await mobile.locator('#tree-account').getByRole('link', {name: /GA 128/}).isVisible(), true);
  await mobile.getByRole('button', {name: 'Spiritual heart germ'}).tap();
  assert.equal(await mobile.locator('#tree-account').getByRole('link', {name: /GA 231 · 1923-11-17/}).isVisible(), true);
  await mobile.goto(root + '/atlas/living-tree.html?concept=angeloi&account=life-thread#tree-detail');
  await mobile.locator('#tree-account').getByRole('heading', {name: 'Continuity between lives'}).waitFor();
  assert.match(await mobile.locator('#tree-account').innerText(), /distinguishes it from governing karma/);
  assert.equal(await mobile.evaluate(() => document.activeElement.id), 'tree-detail');
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await mobile.goto(root + '/atlas/living-tree.html?journey=ga231&step=moon-return#journey-stage');
  await mobile.locator('#journey-stage').getByRole('heading', {name: 'Moon and preparation for birth'}).waitFor();
  assert.equal(await mobile.evaluate(() => document.activeElement.id), 'journey-stage');
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await mobile.getByRole('navigation', {name: 'Adjacent itinerary stages'}).getByRole('link', {name: /Previous · Venus and Mercury/}).tap();
  await mobile.locator('#journey-stage').getByRole('heading', {name: 'Venus and Mercury on return'}).waitFor();
  assert.match(await mobile.locator('#journey-stage').innerText(), /mentions them in reverse order in §21/);
  await mobile.getByRole('link', {name: 'Compare accounts', exact: true}).tap();
  await mobile.getByRole('heading', {name: 'Jupiter and Saturn between lives', exact: true}).waitFor();
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await mobile.goto(root + '/atlas/human-evolution.html');
  await mobile.getByRole('link', {name: 'Human constitution', exact: true}).tap();
  await mobile.getByRole('heading', {name: 'The nine members in GA 9'}).waitFor();
  assert.equal(await mobile.evaluate(() => document.activeElement.id), 'tree-constitution');
  await mobile.getByRole('link', {name: 'GA 13 · Seven members'}).tap();
  await mobile.getByRole('heading', {name: 'The seven members in GA 13'}).waitFor();
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(errors, []);
  console.log('Living Tree browser checks passed across desktop and mobile.');
} finally {
  await browser.close();
}
