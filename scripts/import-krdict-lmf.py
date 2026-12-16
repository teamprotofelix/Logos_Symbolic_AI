#!/usr/bin/env python3
"""Extract an offline review dataset from the official KRdict LMF 16 XML."""

import argparse
import hashlib
import json
from pathlib import Path
import re
import unicodedata
import xml.etree.ElementTree as ET


def feature(element, name):
    if element is None:
        return None
    return next((f.get('val') for f in element.findall('feat') if f.get('att') == name), None)


def file_digest(path):
    # The official XML has a DOCTYPE reference. ElementTree does not fetch
    # that DTD. Internal entity declarations are unnecessary for this source.
    digest = hashlib.sha256()
    tail = b''
    with path.open('rb') as source:
        for chunk in iter(lambda: source.read(65536), b''):
            digest.update(chunk)
            boundary = (tail + chunk).upper()
            if b'<!ENTITY' in boundary or b'<![' in boundary:
                raise ValueError(f'{path.name}: unsupported XML declaration')
            tail = chunk[-32:]
    return digest.hexdigest()


def entry_rows(entry):
    entry_id = entry.get('val', '')
    form = feature(entry.find('Lemma'), 'writtenForm')
    if not re.fullmatch(r'[0-9]+', entry_id) or not form:
        return
    lemma = unicodedata.normalize('NFC', form).strip()
    if len(lemma) > 80 or not re.fullmatch(r'[가-힣]+(?: [가-힣]+)*', lemma):
        return
    properties = {
        'lemma': lemma,
        'entryId': entry_id,
        'pos': feature(entry, 'partOfSpeech'),
        'level': feature(entry, 'vocabularyLevel'),
        'category': feature(entry, 'semanticCategory'),
        'unit': feature(entry, 'lexicalUnit'),
        'sourceUrl': f'https://krdict.korean.go.kr/kor/dicSearch/SearchView?ParaWordNo={entry_id}',
    }
    for sense in entry.findall('Sense'):
        sense_id = sense.get('val', '')
        definition = feature(sense, 'definition')
        if not re.fullmatch(r'[0-9]+', sense_id) or not definition:
            continue
        if len(definition) > 2000 or '<' in definition or '>' in definition:
            continue
        # A headword and related idioms can have the same entry and sense
        # numbers. The NFC written form identifies the particular subentry.
        key = f'krdict:{entry_id}:{lemma}:{sense_id}'
        yield {**properties, 'id': key, 'senseId': sense_id, 'definition': definition}


def import_files(files):
    rows = {}
    sources = []
    for path in files:
        sources.append({'file': path.name, 'sha256': file_digest(path)})
        stack = []
        for event, node in ET.iterparse(path, events=('start', 'end')):
            if event == 'start':
                stack.append(node)
                if len(stack) == 1 and (node.tag != 'LexicalResource' or node.get('dtdVersion') != '16'):
                    raise ValueError(f'{path.name}: unsupported LMF schema')
                continue
            if node.tag == 'LexicalEntry':
                for row in entry_rows(node):
                    key = row['id']
                    if key in rows and rows[key] != row:
                        raise ValueError(f'{path.name}: conflicting source identity {key}')
                    rows[key] = row
                if len(stack) > 1:
                    stack[-2].remove(node)
                node.clear()
            stack.pop()
    return {
        'meta': {
            'schema': 'krdict-lmf-review-v1',
            'license': 'CC-BY-SA-2.0-KR',
            'licenseUrl': 'https://creativecommons.org/licenses/by-sa/2.0/kr/',
            'attribution': '국립국어원 한국어기초사전 (뜻풀이 및 제한된 메타데이터 추출, NFC 정규화)',
            'source': 'https://krdict.korean.go.kr/download/downloadPopup',
            'policy': 'https://krdict.korean.go.kr/kor/kboardPolicy/copyRightTermsInfo',
            'inputs': sources,
        },
        'entries': sorted(rows.values(), key=lambda row: (row['lemma'], row['id'])),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    files = sorted(args.directory.rglob('*.xml'))
    if not files:
        parser.error('no XML files')
    result = import_files(files)
    entries = result['entries']
    if not entries:
        parser.error('no supported LMF entries')
    payload = json.dumps(result, ensure_ascii=False, sort_keys=True, separators=(',', ':'))
    args.out.write_text(payload + '\n', encoding='utf-8')
    print('Senses:', len(entries), 'headwords:', len({row['lemma'] for row in entries}))


if __name__ == '__main__':
    main()
