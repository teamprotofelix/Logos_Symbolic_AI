// Original Korean factual summaries; source metadata and bounded statements.
export const astronomyPack={
  "id": "astronomy",
  "version": "1.0.0",
  "category": "과학 · 태양계",
  "sources": [
    {
      "id": "nasa.planets",
      "url": "https://science.nasa.gov/solar-system/planets/",
      "title": "About Planets",
      "publisher": "NASA Science",
      "sourceVersion": "Web page accessed 2026-12-09",
      "retrievedAt": "2026-12-09",
      "rights": "original-facts-only",
      "rightsUrl": "https://www.nasa.gov/nasa-brand-center/images-and-media/",
      "reviewer": "AI-assisted developer; independent human review pending",
      "reviewStatus": "developer_checked"
    },
    {
      "id": "nasa.solar",
      "url": "https://science.nasa.gov/solar-system/solar-system-facts/",
      "title": "Solar System Facts",
      "publisher": "NASA Science",
      "sourceVersion": "Web page accessed 2026-12-09",
      "retrievedAt": "2026-12-09",
      "rights": "original-facts-only",
      "rightsUrl": "https://www.nasa.gov/nasa-brand-center/images-and-media/",
      "reviewer": "AI-assisted developer; independent human review pending",
      "reviewStatus": "developer_checked"
    }
  ],
  "entries": [
    {
      "id": "astronomy.planet",
      "label": "태양계 행성",
      "aliases": [
        "solar system planet"
      ],
      "kind": "class",
      "summary": "태양을 도는 행성으로 분류되는 천체입니다. NASA의 태양계 설명에서 8개 행성을 확인할 수 있습니다.",
      "sourceId": "nasa.planets",
      "locator": "Introduction",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.terrestrial",
      "label": "지구형 행성",
      "aliases": [
        "암석형 행성",
        "terrestrial planet"
      ],
      "kind": "class",
      "summary": "태양계 안쪽에 위치하고 고체 암석 표면을 가진 행성 분류입니다.",
      "sourceId": "nasa.solar",
      "locator": "Structure",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.gasgiant",
      "label": "가스 거대 행성",
      "aliases": [
        "가스 행성",
        "gas giant"
      ],
      "kind": "class",
      "summary": "목성과 토성을 포함하는 거대 행성 분류입니다.",
      "sourceId": "nasa.solar",
      "locator": "Structure",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.icegiant",
      "label": "얼음 거대 행성",
      "aliases": [
        "얼음 행성",
        "ice giant"
      ],
      "kind": "class",
      "summary": "천왕성과 해왕성을 포함하는 거대 행성 분류입니다.",
      "sourceId": "nasa.solar",
      "locator": "Structure",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.dwarf",
      "label": "왜행성",
      "aliases": [
        "dwarf planet"
      ],
      "kind": "class",
      "summary": "태양계에서 행성과 별도로 분류하는 천체 범주입니다.",
      "sourceId": "nasa.planets",
      "locator": "Introduction",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.star",
      "label": "별(항성)",
      "aliases": [
        "항성",
        "star"
      ],
      "kind": "class",
      "summary": "태양과 같이 스스로 빛을 내는 천체입니다.",
      "sourceId": "nasa.solar",
      "locator": "Introduction",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.mercury",
      "label": "수성",
      "aliases": [
        "mercury"
      ],
      "kind": "individual",
      "summary": "수성은(는) 태양계의 지구형 행성으로 분류됩니다. 확인 기준일: 2026-12-09.",
      "sourceId": "nasa.solar",
      "locator": "Structure",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.venus",
      "label": "금성",
      "aliases": [
        "venus"
      ],
      "kind": "individual",
      "summary": "금성은(는) 태양계의 지구형 행성으로 분류됩니다. 확인 기준일: 2026-12-09.",
      "sourceId": "nasa.solar",
      "locator": "Structure",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.earth",
      "label": "지구",
      "aliases": [
        "earth"
      ],
      "kind": "individual",
      "summary": "지구은(는) 태양계의 지구형 행성으로 분류됩니다. 확인 기준일: 2026-12-09.",
      "sourceId": "nasa.solar",
      "locator": "Structure",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.mars",
      "label": "화성",
      "aliases": [
        "mars"
      ],
      "kind": "individual",
      "summary": "화성은(는) 태양계의 지구형 행성으로 분류됩니다. 확인 기준일: 2026-12-09.",
      "sourceId": "nasa.solar",
      "locator": "Structure",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.jupiter",
      "label": "목성",
      "aliases": [
        "jupiter"
      ],
      "kind": "individual",
      "summary": "목성은(는) 태양계의 가스 거대 행성으로 분류됩니다. 확인 기준일: 2026-12-09.",
      "sourceId": "nasa.solar",
      "locator": "Structure",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.saturn",
      "label": "토성",
      "aliases": [
        "saturn"
      ],
      "kind": "individual",
      "summary": "토성은(는) 태양계의 가스 거대 행성으로 분류됩니다. 확인 기준일: 2026-12-09.",
      "sourceId": "nasa.solar",
      "locator": "Structure",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.uranus",
      "label": "천왕성",
      "aliases": [
        "uranus"
      ],
      "kind": "individual",
      "summary": "천왕성은(는) 태양계의 얼음 거대 행성으로 분류됩니다. 확인 기준일: 2026-12-09.",
      "sourceId": "nasa.solar",
      "locator": "Structure",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.neptune",
      "label": "해왕성",
      "aliases": [
        "neptune"
      ],
      "kind": "individual",
      "summary": "해왕성은(는) 태양계의 얼음 거대 행성으로 분류됩니다. 확인 기준일: 2026-12-09.",
      "sourceId": "nasa.solar",
      "locator": "Structure",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.ceres",
      "label": "세레스",
      "aliases": [
        "ceres"
      ],
      "kind": "individual",
      "summary": "세레스은(는) 태양계의 왜행성으로 분류됩니다. 확인 기준일: 2026-12-09.",
      "sourceId": "nasa.planets",
      "locator": "Introduction",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.pluto",
      "label": "명왕성",
      "aliases": [
        "pluto"
      ],
      "kind": "individual",
      "summary": "명왕성은(는) 태양계의 왜행성으로 분류됩니다. 확인 기준일: 2026-12-09.",
      "sourceId": "nasa.planets",
      "locator": "Introduction",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.haumea",
      "label": "하우메아",
      "aliases": [
        "haumea"
      ],
      "kind": "individual",
      "summary": "하우메아은(는) 태양계의 왜행성으로 분류됩니다. 확인 기준일: 2026-12-09.",
      "sourceId": "nasa.planets",
      "locator": "Introduction",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.makemake",
      "label": "마케마케",
      "aliases": [
        "makemake"
      ],
      "kind": "individual",
      "summary": "마케마케은(는) 태양계의 왜행성으로 분류됩니다. 확인 기준일: 2026-12-09.",
      "sourceId": "nasa.planets",
      "locator": "Introduction",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.eris",
      "label": "에리스",
      "aliases": [
        "eris"
      ],
      "kind": "individual",
      "summary": "에리스은(는) 태양계의 왜행성으로 분류됩니다. 확인 기준일: 2026-12-09.",
      "sourceId": "nasa.planets",
      "locator": "Introduction",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.sun",
      "label": "태양",
      "aliases": [
        "sun"
      ],
      "kind": "individual",
      "summary": "태양계 중심의 항성입니다.",
      "sourceId": "nasa.solar",
      "locator": "Introduction",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    }
  ],
  "propositions": [
    {
      "id": "astronomy.terrestrial-planet",
      "subject": "astronomy.terrestrial",
      "predicate": "is_a",
      "object": "astronomy.planet",
      "polarity": "positive",
      "sourceId": "nasa.solar",
      "locator": "Structure",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.gasgiant-planet",
      "subject": "astronomy.gasgiant",
      "predicate": "is_a",
      "object": "astronomy.planet",
      "polarity": "positive",
      "sourceId": "nasa.solar",
      "locator": "Structure",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.icegiant-planet",
      "subject": "astronomy.icegiant",
      "predicate": "is_a",
      "object": "astronomy.planet",
      "polarity": "positive",
      "sourceId": "nasa.solar",
      "locator": "Structure",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.mercury-type",
      "subject": "astronomy.mercury",
      "predicate": "instance_of",
      "object": "astronomy.terrestrial",
      "polarity": "positive",
      "sourceId": "nasa.solar",
      "locator": "Structure",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.venus-type",
      "subject": "astronomy.venus",
      "predicate": "instance_of",
      "object": "astronomy.terrestrial",
      "polarity": "positive",
      "sourceId": "nasa.solar",
      "locator": "Structure",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.earth-type",
      "subject": "astronomy.earth",
      "predicate": "instance_of",
      "object": "astronomy.terrestrial",
      "polarity": "positive",
      "sourceId": "nasa.solar",
      "locator": "Structure",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.mars-type",
      "subject": "astronomy.mars",
      "predicate": "instance_of",
      "object": "astronomy.terrestrial",
      "polarity": "positive",
      "sourceId": "nasa.solar",
      "locator": "Structure",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.jupiter-type",
      "subject": "astronomy.jupiter",
      "predicate": "instance_of",
      "object": "astronomy.gasgiant",
      "polarity": "positive",
      "sourceId": "nasa.solar",
      "locator": "Structure",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.saturn-type",
      "subject": "astronomy.saturn",
      "predicate": "instance_of",
      "object": "astronomy.gasgiant",
      "polarity": "positive",
      "sourceId": "nasa.solar",
      "locator": "Structure",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.uranus-type",
      "subject": "astronomy.uranus",
      "predicate": "instance_of",
      "object": "astronomy.icegiant",
      "polarity": "positive",
      "sourceId": "nasa.solar",
      "locator": "Structure",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.neptune-type",
      "subject": "astronomy.neptune",
      "predicate": "instance_of",
      "object": "astronomy.icegiant",
      "polarity": "positive",
      "sourceId": "nasa.solar",
      "locator": "Structure",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.ceres-type",
      "subject": "astronomy.ceres",
      "predicate": "instance_of",
      "object": "astronomy.dwarf",
      "polarity": "positive",
      "sourceId": "nasa.planets",
      "locator": "Introduction",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.pluto-type",
      "subject": "astronomy.pluto",
      "predicate": "instance_of",
      "object": "astronomy.dwarf",
      "polarity": "positive",
      "sourceId": "nasa.planets",
      "locator": "Introduction",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.haumea-type",
      "subject": "astronomy.haumea",
      "predicate": "instance_of",
      "object": "astronomy.dwarf",
      "polarity": "positive",
      "sourceId": "nasa.planets",
      "locator": "Introduction",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.makemake-type",
      "subject": "astronomy.makemake",
      "predicate": "instance_of",
      "object": "astronomy.dwarf",
      "polarity": "positive",
      "sourceId": "nasa.planets",
      "locator": "Introduction",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.eris-type",
      "subject": "astronomy.eris",
      "predicate": "instance_of",
      "object": "astronomy.dwarf",
      "polarity": "positive",
      "sourceId": "nasa.planets",
      "locator": "Introduction",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.sun-star",
      "subject": "astronomy.sun",
      "predicate": "instance_of",
      "object": "astronomy.star",
      "polarity": "positive",
      "sourceId": "nasa.solar",
      "locator": "Introduction",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    },
    {
      "id": "astronomy.pluto-not-planet",
      "subject": "astronomy.pluto",
      "predicate": "instance_of",
      "object": "astronomy.planet",
      "polarity": "negative",
      "sourceId": "nasa.planets",
      "locator": "Introduction: 2006 reclassification",
      "validFrom": "2026-12-09",
      "validUntil": "2028-12-09"
    }
  ]
};
