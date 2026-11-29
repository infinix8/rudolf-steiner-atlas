const get = (id) => document.getElementById(id);
const detail = get('tree-detail');
const navigation = get('tree-concepts');
const search = get('tree-search');
const layer = get('tree-layer');
const evidence = get('tree-evidence');
const dimensions = {
  origins: 'Spiritual origins',
  'hierarchy-1': 'First Hierarchy',
  'hierarchy-2': 'Second Hierarchy',
  'hierarchy-3': 'Third Hierarchy',
  cosmos: 'The differentiated cosmos',
  human: 'Manifestation and the human being',
  evolution: 'Cosmic evolution and spiritual biography',
  participation: 'Freedom, love and creative participation',
};
const grades = { 'D-S': 'Direct Steiner account', S: 'Contextual reading', C: 'Comparative reading' };
const comparisonURL = '?journey=compare#tree-journey';
let data;
let concepts;
let selectedLane;
let localIndex;

function element(tag, label, className) {
  const node = document.createElement(tag);
  if (label) node.textContent = label;
  if (className) node.className = className;
  return node;
}

function link(label, href, className) {
  const node = element('a', label, className);
  node.href = href;
  return node;
}

function conceptURL(id, account, outline) {
  const params = new URLSearchParams({ concept: id });
  if (layer.value === 'comparison' || id === 'TIP') params.set('layer', 'comparison');
  if (account) params.set('account', account);
  if (outline) params.set('outline', outline);
  return '?' + params + '#tree-detail';
}

function journeyURL(journey, step) {
  const params = new URLSearchParams({ journey: journey.id });
  if (step) params.set('step', step.id);
  return '?' + params + (step ? '#journey-stage' : '#tree-journey');
}

function constitutionURL(model) {
  return '?' + new URLSearchParams({constitution: model.id}) + '#tree-constitution';
}

function processURL(process, lens) {
  return '?' + new URLSearchParams({process: process.id, lens: lens.id}) + '#tree-process';
}

function sourceLink(source) {
  const title = [source.ga, source.date].filter(Boolean).join(' · ') || 'Published reference';
  return link(title + ' · ' + source.title, source.url, 'tree-link');
}

function visibleRelations() {
  const active = data.layers.find((item) => item.id === layer.value);
  return data.relations.filter((r) =>
    active.traditions.includes(r.tradition) && (!evidence.value || evidence.value === r.grade));
}

function queryTerms(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
    .replace(/\bga\s*(0*)(\d+)/g, 'ga$2').trim().split(/\s+/).filter(Boolean);
}

function rebuildNavigation(visible, id) {
  navigation.replaceChildren();
  const terms = queryTerms(search.value);
  const eligible = new Set(visible.flatMap((relation) => relation.concepts));
  const results = data.concepts.filter((concept) => eligible.has(concept.id) &&
    terms.every((term) => localIndex.get(concept.id).includes(term)));
  for (const [key, title] of Object.entries(dimensions)) {
    const matches = results.filter((concept) =>
      (concept.hierarchy ? 'hierarchy-' + concept.hierarchy : concept.dimension) === key);
    if (!matches.length) continue;
    const group = element('ul');
    for (const concept of matches) {
      const item = element('li');
      const target = link(concept.label, conceptURL(concept.id));
      if (concept.id === id) target.setAttribute('aria-current', 'page');
      item.append(target);
      group.append(item);
    }
    navigation.append(element('h3', title), group);
  }
  if (!results.length) navigation.append(element('p', 'No concepts match these filters.'));
  get('tree-status').textContent = results.length + (results.length === 1 ? ' concept shown' : ' concepts shown');
}

function relationshipStep(relation) {
  const item = element('li', null, 'tree-step');
  item.dataset.predicate = relation.predicate;
  const fields = element('dl');
  for (const [label, value] of [
    ...(relation.origin ? [['Origin of what is received', relation.origin]] : []),
    [relation.role_label || 'Acting or receiving participant', relation.actor],
    ['Recipient or field', relation.recipient],
    ['Result described', relation.result],
  ]) {
    const field = element('div');
    field.append(element('dt', label), element('dd', value));
    fields.append(field);
  }
  item.append(fields, element('p', [relation.stage, relation.locator, grades[relation.grade], relation.id].filter(Boolean).join(' · '), 'hint'));
  return item;
}

function showLane(target, lane, relations) {
  target.replaceChildren(element('h3', lane.label), element('p', lane.stage, 'hint'));
  target.dataset.tradition = relations[0].tradition;
  const list = element('ul', null, 'tree-steps');
  const selectedConcept = currentConcept().id;
  const mixed = relations.some((relation) => !relation.concepts.includes(selectedConcept));
  for (const relation of relations) {
    const step = relationshipStep(relation);
    if (mixed && relation.concepts.includes(selectedConcept)) step.classList.add('tree-step-selected');
    list.append(step);
  }
  target.append(list, element('p', lane.limitation, 'hint'), sourceLink(data.sources[lane.source]));
  const records = new Set(relations.filter((row) => row.concepts.includes(selectedConcept)).map((row) => row.id));
  const itineraryLinks = data.journeys.flatMap((journey) => journey.steps
    .filter((step) => step.relations.some((id) => records.has(id)))
    .map((step) => link(journey.ga + ' · ' + step.label, journeyURL(journey, step), 'pick')));
  if (itineraryLinks.length) {
    const jumps = element('div', null, 'picks');
    jumps.append(...itineraryLinks);
    target.append(element('h3', 'Read in the itinerary', 'tree-related'), jumps);
  }
  const processLinks = (data.processes ?? []).flatMap((process) => process.lenses
    .filter((lens) => lens.relations.some((id) => records.has(id)))
    .map((lens) => link(lens.label, processURL(process, lens), 'pick')));
  if (processLinks.length) {
    const jumps = element('div', null, 'picks');
    jumps.append(...processLinks);
    target.append(element('h3', 'Explore speech and expression', 'tree-related'), jumps);
  }
  const related = [...new Set(relations.flatMap((relation) => relation.concepts))]
    .filter((id) => id !== selectedConcept);
  if (!related.length) return;
  const links = element('div', null, 'picks');
  links.append(...related.map((id) => link(concepts.get(id).label, conceptURL(id, lane.id), 'pick')));
  target.append(element('h3', 'Follow a related concept', 'tree-related'), links);
}

function journeyAccounts(active) {
  const accounts = element('nav', null, 'picks journey-accounts');
  accounts.setAttribute('aria-label', 'Source itineraries');
  for (const item of data.journeys) {
    const target = link(item.label, journeyURL(item), 'pick');
    if (item.id === active) target.setAttribute('aria-current', 'page');
    accounts.append(target);
  }
  const comparison = link('Compare accounts', comparisonURL, 'pick');
  if (active === 'compare') comparison.setAttribute('aria-current', 'page');
  accounts.append(comparison);
  return accounts;
}

function activateView(view, url, focus = get('tree-' + view)) {
  get('tree-concept-view').hidden = true;
  get('tree-concept-mode').removeAttribute('aria-current');
  const tab = get('tree-' + view + '-mode');
  tab.setAttribute('aria-current', 'page');
  tab.href = url;
  get('tree-' + view).hidden = false;
  if (location.hash === '#' + focus.id) {
    focus.focus({preventScroll: true});
    focus.scrollIntoView({block: 'start'});
  }
}

function renderConstitution(params) {
  const model = data.constitutions.find((item) => item.id === params.get('constitution')) || data.constitutions[0];
  const row = data.relations.find((item) => item.id === model.relation);
  const lane = data.lanes.find((item) => item.id === row.lane);
  const nav = element('nav', null, 'picks constitution-models');
  nav.setAttribute('aria-label', 'Constitution outlines');
  for (const item of data.constitutions) {
    const target = link(item.label, constitutionURL(item), 'pick');
    if (item.id === model.id) target.setAttribute('aria-current', 'page');
    nav.append(target);
  }
  const opening = element('header', null, 'panel constitution-opening');
  opening.append(element('h2', model.title), nav, element('p', row.result),
    element('p', [lane.stage, row.locator, grades[row.grade], row.id].join(' · '), 'hint'),
    sourceLink(data.sources[lane.source]));

  const groups = element('div', null, 'constitution-groups');
  if (model.groups.length === 1) groups.classList.add('constitution-groups-unified');
  for (const group of model.groups) {
    const panel = element('section', null, 'panel constitution-group');
    const list = element('ol', null, 'constitution-entries');
    for (const entry of group.entries) {
      const tile = element('li');
      if (entry.length > 1) tile.classList.add('constitution-shared-entry');
      for (const id of entry) {
        if (id === 'intellectual' && entry.includes('i')) {
          tile.append(element('span', 'Name used in this outline for', 'hint'));
        }
        tile.append(link(concepts.get(id).label, conceptURL(id, lane.id, model.id)));
      }
      list.append(tile);
    }
    panel.append(element('h3', group.label), list);
    groups.append(panel);
  }
  get('tree-constitution').replaceChildren(opening, groups);
  activateView('constitution', constitutionURL(model));
}

function renderProcess(process, lens) {
  const opening = element('header', null, 'panel process-opening');
  opening.append(element('h2', process.title), element('p', process.summary));
  const choices = element('nav', null, 'panel process-nav');
  choices.setAttribute('aria-label', 'Perspectives on speech');
  const menu = element('ul');
  for (const item of process.lenses) {
    const itemLink = link(item.label, processURL(process, item));
    if (item.id === lens.id) itemLink.setAttribute('aria-current', 'page');
    const entry = element('li');
    entry.append(itemLink);
    menu.append(entry);
  }
  choices.append(menu);

  const explanation = element('article', null, 'panel process-detail');
  explanation.append(element('h3', lens.title), element('p', lens.overview));
  const accounts = new Map();
  for (const id of lens.relations) {
    const row = data.relations.find((item) => item.id === id);
    if (!accounts.has(row.lane)) accounts.set(row.lane, []);
    accounts.get(row.lane).push(row);
  }
  for (const [id, rows] of accounts) {
    const lane = data.lanes.find((item) => item.id === id);
    const account = element('section', null, 'tree-lane process-account');
    const steps = element('ul', null, 'tree-steps');
    steps.append(...rows.map(relationshipStep));
    const jumps = element('div', null, 'picks');
    const members = new Set(rows.flatMap((row) => row.concepts));
    for (const key of members) jumps.append(link(concepts.get(key).label, conceptURL(key, lane.id), 'pick'));
    account.append(element('h4', lane.label), steps, element('p', lane.limitation, 'hint'),
      sourceLink(data.sources[lane.source]), jumps);
    explanation.append(account);
  }
  if (lens.example) {
    explanation.append(element('h4', 'Study example'), element('p', lens.example));
  }
  if (lens.question) {
    const question = element('details', null, 'tree-question');
    question.append(element('summary', 'Open question'), element('p', lens.question));
    explanation.append(question);
  }
  const workspace = element('div', null, 'tree-workspace');
  workspace.append(choices, explanation);
  get('tree-process').replaceChildren(opening, workspace);
  activateView('process', processURL(process, lens));
}

function renderJourneyComparison() {
  const opening = element('header', null, 'panel journey-opening');
  opening.append(element('h2', 'Jupiter and Saturn between lives'), journeyAccounts('compare'),
    element('p', 'Compare how these two 1923 lecture accounts describe access to Jupiter and Saturn.'));
  const cards = element('div', null, 'journey-comparison');
  for (const journey of data.journeys) {
    const card = element('article', null, 'panel journey-compare-card');
    card.setAttribute('aria-label', journey.ga);
    card.append(element('h3', journey.label));
    const witnesses = new Set();
    for (const id of journey.comparison_steps) {
      const step = journey.steps.find((item) => item.id === id);
      card.append(element('h4', step.label));
      for (const number of step.relations) {
        const row = data.relations.find((item) => item.id === number);
        const lane = data.lanes.find((item) => item.id === row.lane);
        witnesses.add(lane.source);
        card.append(element('p', row.result), element('p', row.locator, 'hint'));
      }
      card.append(link('Open stage · ' + step.label, journeyURL(journey, step), 'tree-link'));
    }
    const citations = element('div', null, 'journey-witnesses');
    for (const id of witnesses) citations.append(sourceLink(data.sources[id]));
    card.append(citations);
    cards.append(card);
  }
  const question = element('p', 'Open question. Do the passages describe different modes of access?', 'panel journey-comparison-question');
  get('tree-journey').replaceChildren(opening, cards, question);
  activateView('journey', comparisonURL);
}

function renderJourney(params) {
  const region = get('tree-journey');
  const journey = data.journeys.find((item) => item.id === params.get('journey')) ?? data.journeys[0];
  const step = journey.steps.find((item) => item.id === params.get('step')) ?? journey.steps[0];

  const counterpart = data.journeys.find((item) => item.id !== journey.id);
  const comparison = counterpart.steps.find((item) => item.id === counterpart.comparison_steps[0]);
  const opening = element('header', null, 'panel journey-opening');
  opening.append(element('h2', journey.title), journeyAccounts(journey.id), element('p', journey.summary),
    link('Compare the outer passages in ' + counterpart.ga, journeyURL(counterpart, comparison), 'tree-link'));

  const route = element('nav', null, 'panel journey-route');
  route.setAttribute('aria-label', 'Itinerary stages');
  const stages = element('ol');
  for (const item of journey.steps) {
    const entry = element('li');
    const target = link(item.label, journeyURL(journey, item));
    if (item.id === step.id) target.setAttribute('aria-current', 'step');
    entry.append(target);
    stages.append(entry);
  }
  route.append(element('h3', 'Stages'), stages);

  const panel = element('article', null, 'panel journey-stage');
  panel.id = 'journey-stage';
  panel.tabIndex = -1;
  const heading = element('h3', step.label);
  heading.id = 'journey-stage-title';
  panel.setAttribute('aria-labelledby', heading.id);
  panel.append(heading);
  const relations = step.relations.map((id) => data.relations.find((row) => row.id === id));
  const lanes = [...new Set(relations.map((row) => row.lane))];
  for (const id of lanes) {
    const lane = data.lanes.find((item) => item.id === id);
    const evidence = element('ul', null, 'tree-steps');
    evidence.append(...relations.filter((row) => row.lane === id).map(relationshipStep));
    panel.append(evidence, element('p', lane.limitation, 'hint'), sourceLink(data.sources[lane.source]));
  }
  const related = element('div', null, 'picks');
  const ids = [...new Set(relations.flatMap((row) => row.concepts))];
  for (const id of ids) {
    const account = relations.find((row) => row.concepts.includes(id)).lane;
    related.append(link(concepts.get(id).label, conceptURL(id, account), 'pick'));
  }
  panel.append(element('h4', 'Related concepts'), related);
  const position = journey.steps.indexOf(step);
  const adjacent = element('nav', null, 'picks journey-pager');
  adjacent.setAttribute('aria-label', 'Adjacent itinerary stages');
  for (const [direction, item] of [['Previous', journey.steps[position - 1]], ['Next', journey.steps[position + 1]]]) {
    if (item) adjacent.append(link(direction + ' · ' + item.label, journeyURL(journey, item), 'pick'));
  }
  panel.append(adjacent);

  const workspace = element('div', null, 'tree-workspace journey-workspace');
  workspace.append(route, panel);
  region.replaceChildren(opening, workspace);
  activateView('journey', journeyURL(journey, step), location.hash === '#journey-stage' ? panel : region);
}

function currentConcept() {
  const id = new URLSearchParams(location.search).get('concept');
  const concept = concepts.get(id);
  return concept && (concept.id !== 'TIP' || layer.value === 'comparison') ? concept : concepts.get('thrones');
}

function render() {
  const concept = currentConcept();
  const visible = visibleRelations();
  rebuildNavigation(visible, concept.id);
  const title = element('h2', concept.label);
  detail.replaceChildren(title, element('p', concept.overview, 'tree-overview'),
    element('p', concept.explanation, 'tree-explanation'));
  if (concept.route) detail.append(link('Open the Atlas dossier', concept.route, 'tree-link'));
  const params = new URLSearchParams(location.search);
  const outlines = data.constitutions.filter(({groups}) =>
    groups.some(({entries}) => entries.some((entry) => entry.includes(concept.id))));
  const outline = outlines.find((model) => model.id === params.get('outline')) || outlines[0];
  if (outline) {
    const guide = element('p');
    guide.append(link('Human constitution guide', constitutionURL(outline)));
    detail.append(guide);
  }
  const relevant = new Set(visible.filter((relation) => relation.concepts.includes(concept.id)).map((r) => r.lane));
  const lanes = data.lanes.filter((lane) => relevant.has(lane.id));
  detail.append(element('h3', 'Explore the source accounts'));
  if (!lanes.length) {
    detail.append(element('p', 'No source accounts match the current evidence filter.'));
    return;
  }
  if (!relevant.has(selectedLane)) selectedLane = lanes[0].id;
  const requestedAccount = params.get('account');
  if (requestedAccount && requestedAccount !== selectedLane) {
    history.replaceState(null, '', conceptURL(concept.id, selectedLane, params.get('outline')));
  }
  const controls = element('div', null, 'picks tree-lanes');
  const panel = element('section', null, 'tree-lane');
  panel.id = 'tree-account';
  for (const lane of lanes) {
    const button = element('button', lane.label, 'pick');
    button.type = 'button';
    button.setAttribute('aria-controls', panel.id);
    button.setAttribute('aria-pressed', String(lane.id === selectedLane));
    button.addEventListener('click', () => {
      selectedLane = lane.id;
      history.replaceState(null, '', conceptURL(concept.id, selectedLane, params.get('outline')));
      for (const sibling of controls.children) sibling.setAttribute('aria-pressed', String(sibling === button));
      showLane(panel, lane, visible.filter((r) => r.lane === lane.id));
    });
    controls.append(button);
  }
  const lane = lanes.find((item) => item.id === selectedLane);
  showLane(panel, lane, visible.filter((r) => r.lane === lane.id));
  detail.append(controls, panel);
  if (concept.open_question) {
    const question = element('details', null, 'tree-question');
    question.append(element('summary', 'Open question'), element('p', concept.open_question));
    detail.append(question);
  }
}

function indexConcept(concept) {
  const relationships = data.relations.filter((r) => r.concepts.includes(concept.id));
  const terms = relationships.flatMap((r) => {
    const lane = data.lanes.find((entry) => entry.id === r.lane);
    const source = data.sources[lane.source];
    return [r.id, ...r.inherited_ids, r.predicate.replaceAll('_', ' '), r.actor, r.recipient,
      lane.label, lane.stage, source.ga, source.date, source.title];
  });
  return queryTerms([concept.id, concept.label, ...concept.aliases, ...terms].join(' ')).join(' ');
}

async function start() {
  const response = await fetch('data/living-tree-public.json');
  if (!response.ok) throw new Error('Missing Living Tree data');
  data = await response.json();
  concepts = new Map(data.concepts.map((concept) => [concept.id, concept]));
  const params = new URLSearchParams(location.search);
  const process = data.processes?.find((item) => item.id === params.get('process'));
  if (process) {
    const lens = process.lenses.find((item) => item.id === params.get('lens')) || process.lenses[0];
    renderProcess(process, lens);
    return;
  }
  if (params.has('constitution')) {
    renderConstitution(params);
    return;
  }
  if (params.has('journey')) {
    if (params.get('journey') === 'compare') renderJourneyComparison();
    else renderJourney(params);
    return;
  }
  localIndex = new Map(data.concepts.map((concept) => [concept.id, indexConcept(concept)]));
  layer.append(...data.layers.map((item) => new Option(item.label, item.id)));
  layer.value = params.get('layer') === 'comparison' || params.get('concept') === 'TIP' ? 'comparison' : 'steiner';
  selectedLane = params.get('account');
  search.addEventListener('input', () => rebuildNavigation(visibleRelations(), currentConcept().id));
  evidence.addEventListener('change', render);
  layer.addEventListener('change', () => {
    history.replaceState(null, '', conceptURL(currentConcept().id, selectedLane, params.get('outline')));
    render();
  });
  render();
  if (location.hash === '#tree-detail') {
    detail.focus({preventScroll: true});
    detail.scrollIntoView({block: 'start'});
  }
}

start().catch(() => {
  navigation.replaceChildren(element('p', 'The Living Tree data could not be loaded.'));
  detail.append(link('Continue in the Living Cosmos', 'living-cosmos.html', 'tree-link'));
});
