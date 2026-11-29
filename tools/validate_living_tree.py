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
    print(f'Living Tree validated: {len(concepts)} concepts, {len(relations)} relationships, {len(lanes)} source accounts, {stage_count} itinerary stages')


if __name__ == '__main__':
    main()
