#!/usr/bin/env python3
"""Check the public Living Tree dataset, hierarchy coverage and Atlas routes."""

import json
import re
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
ATLAS = ROOT / 'atlas'
RANKS = {
    1: {'seraphim', 'cherubim', 'thrones'},
    2: {'kyriotetes', 'dynamis', 'exusiai'},
    3: {'archai', 'archangeloi', 'angeloi'},
}
PRIVATE = re.compile(r'chatgpt\.com/(?:library|api/library)|libfile_|sediment://|oai-library://|/workspace/', re.I)


def by_id(rows):
    index = {row['id']: row for row in rows}
    assert len(index) == len(rows), 'Duplicate identifier in Living Tree data'
    return index


def local_atlas_route(route):
    parts = urlsplit(route)
    return (
        not parts.scheme and not parts.netloc
        and bool(re.fullmatch(r'[\w-]+\.html', parts.path))
        and (ATLAS / parts.path).is_file()
    )


def main():
    text = (ATLAS / 'data/living-tree-public.json').read_text(encoding='utf-8')
    assert not PRIVATE.search(text), 'Private locator in the Living Tree publication'
    data = json.loads(text)
    assert data['schema_version'] == '1.0.0'
    concepts = by_id(data['concepts'])
    lanes = by_id(data['lanes'])
    sources = data['sources']
    relations = by_id(data['relations'])

    for rank, expected_ids in RANKS.items():
        entries = {key for key, row in concepts.items() if row.get('hierarchy') == rank}
        assert entries == expected_ids, f'Incomplete hierarchy group {rank}'
    assert {key for key, row in concepts.items() if row['type'] == 'spiritual_hierarchy'} == set().union(*RANKS.values())
    assert 'hierarchy' not in concepts['developing-humanity'], 'Humanity belongs outside the nine ranks'

    for concept in concepts.values():
        if concept.get('route'):
            assert local_atlas_route(concept['route']), f'Invalid dossier route for {concept["id"]}'
    for key, source in sources.items():
        url = urlsplit(source['url'])
        assert url.scheme == 'https' and url.netloc in {'rsarchive.org', 'hermetic.net'}, f'Unapproved source URL for {key}'
    for lane in lanes.values():
        assert lane['source'] in sources and lane['limitation'], f'Missing source or limits on {lane["id"]}'

    for key, row in relations.items():
        assert row['lane'] in lanes and row['concepts'], f'Missing lane or concepts on {key}'
        assert set(row['concepts']) <= concepts.keys(), f'Unknown concept on {key}'
        assert all(row[field] for field in ('actor', 'recipient', 'result', 'locator', 'context')), f'Missing evidence fields on {key}'
        assert row['grade'] in {'D-S', 'S', 'C'} and row['tradition'] in {'steiner', 'comparative'}, f'Unknown evidence scope on {key}'
        assert (row['grade'] == 'C') == (row['tradition'] == 'comparative'), f'Comparative scope mismatch on {key}'
    assert set(lanes) == {row['lane'] for row in relations.values()}, 'Source account without evidence'
    assert set(concepts) == {key for row in relations.values() for key in row['concepts']}, 'Concept without evidence'

    stages = [row['stage'] for row in relations.values() if row['lane'] == 'human-stages']
    assert stages == ['Old Saturn', 'Old Sun', 'Old Moon', 'Earth'], 'Incorrect order in the human-stage source account'

    journeys = by_id(data['journeys'])
    assert set(journeys) == {'ga227', 'ga231'}, 'Expected independently navigable GA 227 and GA 231 itineraries'
    stage_count = 0
    for key, journey in journeys.items():
        assert journey['ga'] == 'GA ' + key[2:] and journey['summary']
        steps = by_id(journey['steps'])
        stage_count += len(steps)
        comparison = journey['comparison_steps']
        assert comparison and len(comparison) == len(set(comparison)), f'Empty or repeated comparison stages in {key}'
        assert set(comparison) <= steps.keys(), f'Missing comparison stage in {key}'
        seen = set()
        for step_id, step in steps.items():
            records = set(step['relations'])
            assert records and len(records) == len(step['relations']), f'Empty or duplicate evidence in {key}/{step_id}'
            assert records <= relations.keys() and not records.intersection(seen), f'Invalid or repeated evidence in {key}/{step_id}'
            for number in records:
                row = relations[number]
                source = sources[lanes[row['lane']]['source']]
                assert source['ga'] == journey['ga'] and row['tradition'] == 'steiner', f'Mixed source scope in {key}/{step_id}'
            seen.update(records)
    outlines = by_id(data['constitutions'])
    outline_sizes = {'ga9-nine': 9, 'ga9-seven': 7, 'ga13-four': 4, 'ga13-seven': 7}
    assert outlines.keys() == outline_sizes.keys(), 'Missing or unexpected constitution outlines'
    for key, outline in outlines.items():
        row = relations[outline['relation']]
        source = sources[lanes[row['lane']]['source']]
        expected_ga = 'GA ' + key.split('-')[0][2:]
        assert source['ga'] == expected_ga and row['context'] == 'human', f'Mixed source scope in {key}'
        groups = outline['groups']
        assert all(group['label'] and group['entries'] for group in groups), f'Empty constitution group in {key}'
        entries = [entry for group in groups for entry in group['entries']]
        members = [member for entry in entries for member in entry]
        assert len(entries) == outline_sizes[key] and all(entries), f'Incorrect member count in {key}'
        assert len(members) == len(set(members)) and set(members) <= set(row['concepts']), f'Unsupported or repeated member in {key}'
        assert all(concepts[member]['type'] == 'human_member' for member in members), f'Incorrect member type in {key}'

    processes = by_id(data['processes'])
    speech_sources = {
        'formation': {'ga218-ix', 'ga231-iv'},
        'cosmic-word': {'ga231-iv'},
        'planetary-cooperation': {'ga228-i'},
        'choosing-words': {'ga4-xii', 'ga26-freedom'},
        'receiving-words': {'ga293-viii'},
        'consequences': {'ga218-ix'},
    }
    assert 'speech' in processes
    lens_count = 0
    for process in processes.values():
        assert process['title'] and process['summary']
        lenses = by_id(process['lenses'])
        assert lenses
        lens_count += len(lenses)
        for key, lens in lenses.items():
            records = lens['relations']
            assert lens['label'] and lens['title'] and lens['overview']
            assert records and len(records) == len(set(records)) and set(records) <= relations.keys(), f'Invalid records in {key}'
        if process['id'] == 'speech':
            assert lenses.keys() == speech_sources.keys(), 'Missing speech perspective'
            for key, lens in lenses.items():
                witnesses = {lanes[relations[record]['lane']]['source'] for record in lens['relations']}
                assert witnesses == speech_sources[key], f'Unexpected speech source scope in {key}'

    print(f'Living Tree validated: {len(concepts)} concepts, {len(relations)} relationships, {len(lanes)} source accounts, '
          f'{stage_count} itinerary stages, {len(outlines)} constitution outlines, {lens_count} process perspectives')


if __name__ == '__main__':
    main()
