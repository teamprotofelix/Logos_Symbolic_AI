// Original Korean factual summaries; source metadata and bounded statements.
export const computingPack={
  "id": "computing",
  "version": "1.0.0",
  "category": "컴퓨팅 · 자료구조 및 탐색",
  "sources": [
    {
      "id": "nist.dads",
      "url": "https://www.nist.gov/publications/dads-line-dictionary-algorithms-and-data-structures",
      "title": "DADS: The On-Line Dictionary of Algorithms and Data Structures",
      "publisher": "NIST",
      "sourceVersion": "NISTIR 8318 (2020)",
      "retrievedAt": "2026-12-09",
      "rights": "original-facts-only",
      "rightsUrl": "https://xlinux.nist.gov/dads/Other/creditNotice.html",
      "reviewer": "AI-assisted developer; independent human review pending",
      "reviewStatus": "developer_checked"
    },
    {
      "id": "dads.binarysearch",
      "url": "https://xlinux.nist.gov/dads/HTML/binarySearch.html",
      "title": "binary search",
      "publisher": "NIST DADS",
      "sourceVersion": "DADS entry",
      "retrievedAt": "2026-12-09",
      "rights": "dads-public-domain-non-crc",
      "rightsUrl": "https://xlinux.nist.gov/dads/Other/creditNotice.html",
      "reviewer": "AI-assisted developer; independent human review pending",
      "reviewStatus": "developer_checked"
    },
    {
      "id": "dads.stack",
      "url": "https://xlinux.nist.gov/dads/HTML/stack.html",
      "title": "stack",
      "publisher": "NIST DADS",
      "sourceVersion": "DADS entry",
      "retrievedAt": "2026-12-09",
      "rights": "dads-public-domain-non-crc",
      "rightsUrl": "https://xlinux.nist.gov/dads/Other/creditNotice.html",
      "reviewer": "AI-assisted developer; independent human review pending",
      "reviewStatus": "developer_checked"
    },
    {
      "id": "dads.queue",
      "url": "https://xlinux.nist.gov/dads/HTML/queue.html",
      "title": "queue",
      "publisher": "NIST DADS",
      "sourceVersion": "2020-12-14",
      "retrievedAt": "2026-12-09",
      "rights": "dads-public-domain-non-crc",
      "rightsUrl": "https://xlinux.nist.gov/dads/Other/creditNotice.html",
      "reviewer": "AI-assisted developer; independent human review pending",
      "reviewStatus": "developer_checked"
    },
    {
      "id": "dads.bst",
      "url": "https://xlinux.nist.gov/dads/HTML/binarySearchTree.html",
      "title": "binary search tree",
      "publisher": "NIST DADS",
      "sourceVersion": "2021-08-30",
      "retrievedAt": "2026-12-09",
      "rights": "dads-public-domain-non-crc",
      "rightsUrl": "https://xlinux.nist.gov/dads/Other/creditNotice.html",
      "reviewer": "AI-assisted developer; independent human review pending",
      "reviewStatus": "developer_checked"
    },
    {
      "id": "dads.list",
      "url": "https://xlinux.nist.gov/dads/HTML/linkedList.html",
      "title": "linked list",
      "publisher": "NIST DADS",
      "sourceVersion": "2022-01-24",
      "retrievedAt": "2026-12-09",
      "rights": "dads-public-domain-non-crc",
      "rightsUrl": "https://xlinux.nist.gov/dads/Other/creditNotice.html",
      "reviewer": "AI-assisted developer; independent human review pending",
      "reviewStatus": "developer_checked"
    },
    {
      "id": "dads.array",
      "url": "https://xlinux.nist.gov/dads/HTML/array.html",
      "title": "array",
      "publisher": "NIST DADS",
      "sourceVersion": "DADS entry",
      "retrievedAt": "2026-12-09",
      "rights": "dads-public-domain-non-crc",
      "rightsUrl": "https://xlinux.nist.gov/dads/Other/creditNotice.html",
      "reviewer": "AI-assisted developer; independent human review pending",
      "reviewStatus": "developer_checked"
    },
    {
      "id": "dads.linear",
      "url": "https://xlinux.nist.gov/dads/HTML/linearSearch.html",
      "title": "linear search",
      "publisher": "NIST DADS",
      "sourceVersion": "2022-04-21",
      "retrievedAt": "2026-12-09",
      "rights": "dads-public-domain-non-crc",
      "rightsUrl": "https://xlinux.nist.gov/dads/Other/creditNotice.html",
      "reviewer": "AI-assisted developer; independent human review pending",
      "reviewStatus": "developer_checked"
    }
  ],
  "entries": [
    {
      "id": "computing.algorithm",
      "label": "알고리즘 분류",
      "aliases": [
        "algorithm class"
      ],
      "kind": "class",
      "summary": "문제를 해결하기 위한 계산 절차들의 범주입니다.",
      "sourceId": "nist.dads",
      "locator": "Abstract",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "computing.search",
      "label": "탐색 알고리즘",
      "aliases": [
        "search algorithm"
      ],
      "kind": "class",
      "summary": "저장된 자료에서 목표를 찾는 알고리즘의 범주입니다.",
      "sourceId": "dads.binarysearch",
      "locator": "Generalization",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "computing.structure",
      "label": "자료구조",
      "aliases": [
        "data structure"
      ],
      "kind": "class",
      "summary": "데이터 항목을 조직하여 접근·변경할 수 있게 하는 구조의 범주입니다.",
      "sourceId": "nist.dads",
      "locator": "Abstract",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "computing.adt",
      "label": "추상 자료형",
      "aliases": [
        "abstract data type",
        "adt"
      ],
      "kind": "class",
      "summary": "구현보다 제공되는 연산과 그 동작으로 자료형을 설명합니다.",
      "sourceId": "dads.stack",
      "locator": "Formal Definition",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "computing.tree",
      "label": "이진 트리",
      "aliases": [
        "binary tree"
      ],
      "kind": "class",
      "summary": "각 노드의 자식이 최대 두 개인 트리입니다.",
      "sourceId": "dads.bst",
      "locator": "Definition / Generalization",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "computing.binarysearch",
      "label": "이진 탐색",
      "aliases": [
        "binary search",
        "이분 탐색"
      ],
      "kind": "class",
      "summary": "정렬된 배열에서 가운데 값을 비교해 후보 범위를 반복적으로 절반으로 줄이는 탐색입니다.",
      "sourceId": "dads.binarysearch",
      "locator": "Definition / Generalization",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "computing.stack",
      "label": "스택",
      "aliases": [
        "stack",
        "lifo"
      ],
      "kind": "class",
      "summary": "마지막에 넣은 항목을 먼저 꺼내는 자료구조입니다.",
      "sourceId": "dads.stack",
      "locator": "Definition / Generalization",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "computing.queue",
      "label": "큐",
      "aliases": [
        "queue",
        "fifo"
      ],
      "kind": "class",
      "summary": "먼저 넣은 항목을 먼저 꺼내는 자료구조입니다.",
      "sourceId": "dads.queue",
      "locator": "Definition / Generalization",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "computing.bst",
      "label": "이진 탐색 트리",
      "aliases": [
        "binary search tree",
        "bst"
      ],
      "kind": "class",
      "summary": "노드의 왼쪽 부분 트리에는 더 작은 키, 오른쪽에는 더 큰 키가 놓이는 이진 트리입니다(중복 키 정책은 구현에 따름).",
      "sourceId": "dads.bst",
      "locator": "Definition / Generalization",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "computing.list",
      "label": "연결 리스트",
      "aliases": [
        "linked list",
        "단일 연결 리스트"
      ],
      "kind": "class",
      "summary": "각 항목의 연결을 따라 다음 항목에 접근하는 리스트 구조입니다.",
      "sourceId": "dads.list",
      "locator": "Definition / type",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "computing.array",
      "label": "배열 자료구조",
      "aliases": [
        "array",
        "배열"
      ],
      "kind": "class",
      "summary": "정수 인덱스로 항목에 접근할 수 있는 자료구조입니다.",
      "sourceId": "dads.array",
      "locator": "Definition / type",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "computing.linear",
      "label": "선형 탐색",
      "aliases": [
        "linear search",
        "순차 탐색",
        "sequential search"
      ],
      "kind": "class",
      "summary": "배열이나 리스트를 한 항목씩 확인하여 목표를 찾는 방법입니다.",
      "sourceId": "dads.linear",
      "locator": "Definition / Generalization",
      "validFrom": "2026-12-09",
      "validUntil": null
    }
  ],
  "propositions": [
    {
      "id": "computing.binarysearch-type",
      "subject": "computing.binarysearch",
      "predicate": "is_a",
      "object": "computing.search",
      "polarity": "positive",
      "sourceId": "dads.binarysearch",
      "locator": "Definition / Generalization",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "computing.stack-type",
      "subject": "computing.stack",
      "predicate": "is_a",
      "object": "computing.adt",
      "polarity": "positive",
      "sourceId": "dads.stack",
      "locator": "Definition / Generalization",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "computing.queue-type",
      "subject": "computing.queue",
      "predicate": "is_a",
      "object": "computing.adt",
      "polarity": "positive",
      "sourceId": "dads.queue",
      "locator": "Definition / Generalization",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "computing.bst-type",
      "subject": "computing.bst",
      "predicate": "is_a",
      "object": "computing.tree",
      "polarity": "positive",
      "sourceId": "dads.bst",
      "locator": "Definition / Generalization",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "computing.list-type",
      "subject": "computing.list",
      "predicate": "is_a",
      "object": "computing.structure",
      "polarity": "positive",
      "sourceId": "dads.list",
      "locator": "Definition / type",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "computing.array-type",
      "subject": "computing.array",
      "predicate": "is_a",
      "object": "computing.structure",
      "polarity": "positive",
      "sourceId": "dads.array",
      "locator": "Definition / type",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "computing.search-algorithm",
      "subject": "computing.search",
      "predicate": "is_a",
      "object": "computing.algorithm",
      "polarity": "positive",
      "sourceId": "dads.binarysearch",
      "locator": "algorithm / Generalization",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "computing.tree-structure",
      "subject": "computing.tree",
      "predicate": "is_a",
      "object": "computing.structure",
      "polarity": "positive",
      "sourceId": "dads.bst",
      "locator": "data structure / Generalization",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "computing.linear-type",
      "subject": "computing.linear",
      "predicate": "is_a",
      "object": "computing.search",
      "polarity": "positive",
      "sourceId": "dads.linear",
      "locator": "Generalization",
      "validFrom": "2026-12-09",
      "validUntil": null
    }
  ]
};
