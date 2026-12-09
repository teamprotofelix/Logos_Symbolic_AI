// Original Korean factual summaries; source metadata and bounded statements.
export const measurementPack={
  "id": "measurement",
  "version": "1.0.0",
  "category": "과학 · 측정",
  "sources": [
    {
      "id": "nist.si",
      "url": "https://www.nist.gov/pml/owm/metric-si/si-units",
      "title": "SI Units",
      "publisher": "NIST",
      "sourceVersion": "Web page accessed 2026-12-09",
      "retrievedAt": "2026-12-09",
      "rights": "us-government-information",
      "rightsUrl": "https://www.nist.gov/copyrights-disclaimers",
      "reviewer": "AI-assisted developer; independent human review pending",
      "reviewStatus": "developer_checked"
    },
    {
      "id": "nist.sp811",
      "url": "https://www.nist.gov/pml/special-publication-811/nist-guide-si-chapter-4-two-classes-si-units-and-si-prefixes",
      "title": "NIST Guide to the SI, Chapter 4",
      "publisher": "NIST",
      "sourceVersion": "Chapter 4, tables 1–5 (includes 2022 prefixes); not pre-2019 base-unit definitions",
      "retrievedAt": "2026-12-09",
      "rights": "us-government-information",
      "rightsUrl": "https://www.nist.gov/copyrights-disclaimers",
      "reviewer": "AI-assisted developer; independent human review pending",
      "reviewStatus": "developer_checked"
    }
  ],
  "entries": [
    {
      "id": "measurement.si",
      "label": "SI 단위",
      "aliases": [
        "국제단위계 단위",
        "si unit"
      ],
      "kind": "class",
      "summary": "국제단위계에서 정한 측정 단위입니다.",
      "sourceId": "nist.si",
      "locator": "Base and Derived Units / Prefixes",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.base",
      "label": "SI 기본 단위",
      "aliases": [
        "기본 SI 단위",
        "si base unit"
      ],
      "kind": "class",
      "summary": "길이·질량·시간 등 일곱 기본량의 단위입니다.",
      "sourceId": "nist.si",
      "locator": "Base and Derived Units / Prefixes",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.derived",
      "label": "SI 유도 단위",
      "aliases": [
        "유도 SI 단위",
        "si derived unit"
      ],
      "kind": "class",
      "summary": "기본 단위의 곱과 거듭제곱으로 표현하는 단위입니다.",
      "sourceId": "nist.si",
      "locator": "Base and Derived Units / Prefixes",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.prefix",
      "label": "SI 접두어",
      "aliases": [
        "십진 접두어",
        "si prefix"
      ],
      "kind": "class",
      "summary": "단위 앞에 붙여 십진 배수 또는 분수를 표시하는 접두어입니다.",
      "sourceId": "nist.si",
      "locator": "Base and Derived Units / Prefixes",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.meter",
      "label": "미터",
      "aliases": [
        "meter"
      ],
      "kind": "individual",
      "summary": "길이의 SI 기본 단위이며 기호는 m입니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 1: meter",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.kilogram",
      "label": "킬로그램",
      "aliases": [
        "kilogram"
      ],
      "kind": "individual",
      "summary": "질량의 SI 기본 단위이며 기호는 kg입니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 1: kilogram",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.second",
      "label": "초 단위",
      "aliases": [
        "second"
      ],
      "kind": "individual",
      "summary": "시간의 SI 기본 단위이며 기호는 s입니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 1: second",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.ampere",
      "label": "암페어",
      "aliases": [
        "ampere"
      ],
      "kind": "individual",
      "summary": "전류의 SI 기본 단위이며 기호는 A입니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 1: ampere",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.kelvin",
      "label": "켈빈",
      "aliases": [
        "kelvin"
      ],
      "kind": "individual",
      "summary": "열역학적 온도의 SI 기본 단위이며 기호는 K입니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 1: kelvin",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.mole",
      "label": "몰 단위",
      "aliases": [
        "mole"
      ],
      "kind": "individual",
      "summary": "물질량의 SI 기본 단위이며 기호는 mol입니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 1: mole",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.candela",
      "label": "칸델라",
      "aliases": [
        "candela"
      ],
      "kind": "individual",
      "summary": "광도의 SI 기본 단위이며 기호는 cd입니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 1: candela",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.radian",
      "label": "라디안",
      "aliases": [
        "radian"
      ],
      "kind": "individual",
      "summary": "평면각에 쓰는 SI 유도 단위입니다. 기호: rad. 단위 관계: 1.",
      "sourceId": "nist.sp811",
      "locator": "Table 3: radian",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.steradian",
      "label": "스테라디안",
      "aliases": [
        "steradian"
      ],
      "kind": "individual",
      "summary": "입체각에 쓰는 SI 유도 단위입니다. 기호: sr. 단위 관계: 1.",
      "sourceId": "nist.sp811",
      "locator": "Table 3: steradian",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.hertz",
      "label": "헤르츠",
      "aliases": [
        "hertz"
      ],
      "kind": "individual",
      "summary": "주기적 현상의 주파수에 쓰는 SI 유도 단위입니다. 기호: Hz. 단위 관계: s⁻¹.",
      "sourceId": "nist.sp811",
      "locator": "Table 3: hertz",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.newton",
      "label": "뉴턴 단위",
      "aliases": [
        "newton unit"
      ],
      "kind": "individual",
      "summary": "힘에 쓰는 SI 유도 단위입니다. 기호: N. 단위 관계: kg·m/s².",
      "sourceId": "nist.sp811",
      "locator": "Table 3: newton unit",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.pascal",
      "label": "파스칼 단위",
      "aliases": [
        "pascal unit"
      ],
      "kind": "individual",
      "summary": "압력에 쓰는 SI 유도 단위입니다. 기호: Pa. 단위 관계: N/m².",
      "sourceId": "nist.sp811",
      "locator": "Table 3: pascal unit",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.joule",
      "label": "줄 단위",
      "aliases": [
        "joule"
      ],
      "kind": "individual",
      "summary": "에너지·일에 쓰는 SI 유도 단위입니다. 기호: J. 단위 관계: N·m.",
      "sourceId": "nist.sp811",
      "locator": "Table 3: joule",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.watt",
      "label": "와트",
      "aliases": [
        "watt"
      ],
      "kind": "individual",
      "summary": "일률에 쓰는 SI 유도 단위입니다. 기호: W. 단위 관계: J/s.",
      "sourceId": "nist.sp811",
      "locator": "Table 3: watt",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.coulomb",
      "label": "쿨롬",
      "aliases": [
        "coulomb"
      ],
      "kind": "individual",
      "summary": "전하에 쓰는 SI 유도 단위입니다. 기호: C. 단위 관계: A·s.",
      "sourceId": "nist.sp811",
      "locator": "Table 3: coulomb",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.volt",
      "label": "볼트 단위",
      "aliases": [
        "volt"
      ],
      "kind": "individual",
      "summary": "전위차에 쓰는 SI 유도 단위입니다. 기호: V. 단위 관계: W/A.",
      "sourceId": "nist.sp811",
      "locator": "Table 3: volt",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.farad",
      "label": "패럿",
      "aliases": [
        "farad"
      ],
      "kind": "individual",
      "summary": "정전용량에 쓰는 SI 유도 단위입니다. 기호: F. 단위 관계: C/V.",
      "sourceId": "nist.sp811",
      "locator": "Table 3: farad",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.ohm",
      "label": "옴 단위",
      "aliases": [
        "ohm"
      ],
      "kind": "individual",
      "summary": "전기 저항에 쓰는 SI 유도 단위입니다. 기호: Ω. 단위 관계: V/A.",
      "sourceId": "nist.sp811",
      "locator": "Table 3: ohm",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.siemens",
      "label": "지멘스 단위",
      "aliases": [
        "siemens unit"
      ],
      "kind": "individual",
      "summary": "전기 컨덕턴스에 쓰는 SI 유도 단위입니다. 기호: S. 단위 관계: A/V.",
      "sourceId": "nist.sp811",
      "locator": "Table 3: siemens unit",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.weber",
      "label": "웨버 단위",
      "aliases": [
        "weber unit"
      ],
      "kind": "individual",
      "summary": "자기 선속에 쓰는 SI 유도 단위입니다. 기호: Wb. 단위 관계: V·s.",
      "sourceId": "nist.sp811",
      "locator": "Table 3: weber unit",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.tesla",
      "label": "테슬라 단위",
      "aliases": [
        "tesla unit"
      ],
      "kind": "individual",
      "summary": "자속 밀도에 쓰는 SI 유도 단위입니다. 기호: T. 단위 관계: Wb/m².",
      "sourceId": "nist.sp811",
      "locator": "Table 3: tesla unit",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.henry",
      "label": "헨리 단위",
      "aliases": [
        "henry unit"
      ],
      "kind": "individual",
      "summary": "인덕턴스에 쓰는 SI 유도 단위입니다. 기호: H. 단위 관계: Wb/A.",
      "sourceId": "nist.sp811",
      "locator": "Table 3: henry unit",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.celsius",
      "label": "섭씨 온도 단위",
      "aliases": [
        "degree celsius"
      ],
      "kind": "individual",
      "summary": "섭씨 온도에 쓰는 SI 유도 단위입니다. 기호: °C. 단위 관계: 온도 간격 1 °C = 1 K.",
      "sourceId": "nist.sp811",
      "locator": "Table 3: degree celsius",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.lumen",
      "label": "루멘",
      "aliases": [
        "lumen"
      ],
      "kind": "individual",
      "summary": "광선속에 쓰는 SI 유도 단위입니다. 기호: lm. 단위 관계: cd·sr.",
      "sourceId": "nist.sp811",
      "locator": "Table 3: lumen",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.lux",
      "label": "럭스",
      "aliases": [
        "lux"
      ],
      "kind": "individual",
      "summary": "조도에 쓰는 SI 유도 단위입니다. 기호: lx. 단위 관계: lm/m².",
      "sourceId": "nist.sp811",
      "locator": "Table 3: lux",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.becquerel",
      "label": "베크렐",
      "aliases": [
        "becquerel"
      ],
      "kind": "individual",
      "summary": "방사성 핵종의 방사능에 쓰는 SI 유도 단위입니다. 기호: Bq. 단위 관계: s⁻¹.",
      "sourceId": "nist.sp811",
      "locator": "Table 3: becquerel",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.gray",
      "label": "그레이 단위",
      "aliases": [
        "gray unit"
      ],
      "kind": "individual",
      "summary": "흡수선량에 쓰는 SI 유도 단위입니다. 기호: Gy. 단위 관계: J/kg.",
      "sourceId": "nist.sp811",
      "locator": "Table 3: gray unit",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.sievert",
      "label": "시버트",
      "aliases": [
        "sievert"
      ],
      "kind": "individual",
      "summary": "선량 당량 등의 방사선 방호량에 쓰는 SI 유도 단위입니다. 기호: Sv. 단위 관계: J/kg.",
      "sourceId": "nist.sp811",
      "locator": "Table 3: sievert",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.katal",
      "label": "카탈",
      "aliases": [
        "katal"
      ],
      "kind": "individual",
      "summary": "촉매 활성에 쓰는 SI 유도 단위입니다. 기호: kat. 단위 관계: mol/s.",
      "sourceId": "nist.sp811",
      "locator": "Table 3: katal",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.area",
      "label": "제곱미터",
      "aliases": [
        "square meter"
      ],
      "kind": "individual",
      "summary": "면적를 표현할 수 있는 SI 유도 단위로 기호는 m²입니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 2: square meter",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.volume",
      "label": "세제곱미터",
      "aliases": [
        "cubic meter"
      ],
      "kind": "individual",
      "summary": "부피를 표현할 수 있는 SI 유도 단위로 기호는 m³입니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 2: cubic meter",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.velocity",
      "label": "초당 미터",
      "aliases": [
        "meter per second"
      ],
      "kind": "individual",
      "summary": "속도를 표현할 수 있는 SI 유도 단위로 기호는 m/s입니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 2: meter per second",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.acceleration",
      "label": "초제곱당 미터",
      "aliases": [
        "meter per second squared"
      ],
      "kind": "individual",
      "summary": "가속도를 표현할 수 있는 SI 유도 단위로 기호는 m/s²입니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 2: meter per second squared",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.wavenumber",
      "label": "미터 역수",
      "aliases": [
        "reciprocal meter"
      ],
      "kind": "individual",
      "summary": "파수를 표현할 수 있는 SI 유도 단위로 기호는 m⁻¹입니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 2: reciprocal meter",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.density",
      "label": "세제곱미터당 킬로그램",
      "aliases": [
        "kilogram per cubic meter"
      ],
      "kind": "individual",
      "summary": "질량 밀도를 표현할 수 있는 SI 유도 단위로 기호는 kg/m³입니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 2: kilogram per cubic meter",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.specificvolume",
      "label": "킬로그램당 세제곱미터",
      "aliases": [
        "cubic meter per kilogram"
      ],
      "kind": "individual",
      "summary": "비체적를 표현할 수 있는 SI 유도 단위로 기호는 m³/kg입니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 2: cubic meter per kilogram",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.currentdensity",
      "label": "제곱미터당 암페어",
      "aliases": [
        "ampere per square meter"
      ],
      "kind": "individual",
      "summary": "전류 밀도를 표현할 수 있는 SI 유도 단위로 기호는 A/m²입니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 2: ampere per square meter",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.fieldstrength",
      "label": "미터당 암페어",
      "aliases": [
        "ampere per meter"
      ],
      "kind": "individual",
      "summary": "자기장 세기를 표현할 수 있는 SI 유도 단위로 기호는 A/m입니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 2: ampere per meter",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.luminance",
      "label": "제곱미터당 칸델라",
      "aliases": [
        "candela per square meter"
      ],
      "kind": "individual",
      "summary": "휘도를 표현할 수 있는 SI 유도 단위로 기호는 cd/m²입니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 2: candela per square meter",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.concentration",
      "label": "세제곱미터당 몰",
      "aliases": [
        "mole per cubic meter"
      ],
      "kind": "individual",
      "summary": "물질량 농도를 표현할 수 있는 SI 유도 단위로 기호는 mol/m³입니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 2: mole per cubic meter",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.quetta",
      "label": "퀘타 접두어",
      "aliases": [
        "quetta prefix",
        "퀘타 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 Q, 배수 10^30. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: quetta",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.ronna",
      "label": "론나 접두어",
      "aliases": [
        "ronna prefix",
        "론나 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 R, 배수 10^27. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: ronna",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.yotta",
      "label": "요타 접두어",
      "aliases": [
        "yotta prefix",
        "요타 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 Y, 배수 10^24. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: yotta",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.zetta",
      "label": "제타 접두어",
      "aliases": [
        "zetta prefix",
        "제타 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 Z, 배수 10^21. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: zetta",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.exa",
      "label": "엑사 접두어",
      "aliases": [
        "exa prefix",
        "엑사 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 E, 배수 10^18. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: exa",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.peta",
      "label": "페타 접두어",
      "aliases": [
        "peta prefix",
        "페타 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 P, 배수 10^15. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: peta",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.tera",
      "label": "테라 접두어",
      "aliases": [
        "tera prefix",
        "테라 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 T, 배수 10^12. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: tera",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.giga",
      "label": "기가 접두어",
      "aliases": [
        "giga prefix",
        "기가 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 G, 배수 10^9. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: giga",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.mega",
      "label": "메가 접두어",
      "aliases": [
        "mega prefix",
        "메가 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 M, 배수 10^6. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: mega",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.kilo",
      "label": "킬로 접두어",
      "aliases": [
        "kilo prefix",
        "킬로 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 k, 배수 10^3. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: kilo",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.hecto",
      "label": "헥토 접두어",
      "aliases": [
        "hecto prefix",
        "헥토 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 h, 배수 10^2. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: hecto",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.deka",
      "label": "데카 접두어",
      "aliases": [
        "deka prefix",
        "데카 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 da, 배수 10^1. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: deka",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.deci",
      "label": "데시 접두어",
      "aliases": [
        "deci prefix",
        "데시 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 d, 배수 10^-1. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: deci",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.centi",
      "label": "센티 접두어",
      "aliases": [
        "centi prefix",
        "센티 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 c, 배수 10^-2. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: centi",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.milli",
      "label": "밀리 접두어",
      "aliases": [
        "milli prefix",
        "밀리 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 m, 배수 10^-3. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: milli",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.micro",
      "label": "마이크로 접두어",
      "aliases": [
        "micro prefix",
        "마이크로 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 μ, 배수 10^-6. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: micro",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.nano",
      "label": "나노 접두어",
      "aliases": [
        "nano prefix",
        "나노 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 n, 배수 10^-9. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: nano",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.pico",
      "label": "피코 접두어",
      "aliases": [
        "pico prefix",
        "피코 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 p, 배수 10^-12. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: pico",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.femto",
      "label": "펨토 접두어",
      "aliases": [
        "femto prefix",
        "펨토 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 f, 배수 10^-15. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: femto",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.atto",
      "label": "아토 접두어",
      "aliases": [
        "atto prefix",
        "아토 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 a, 배수 10^-18. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: atto",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.zepto",
      "label": "젭토 접두어",
      "aliases": [
        "zepto prefix",
        "젭토 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 z, 배수 10^-21. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: zepto",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.yocto",
      "label": "욕토 접두어",
      "aliases": [
        "yocto prefix",
        "욕토 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 y, 배수 10^-24. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: yocto",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.ronto",
      "label": "론토 접두어",
      "aliases": [
        "ronto prefix",
        "론토 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 r, 배수 10^-27. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: ronto",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.quecto",
      "label": "퀙토 접두어",
      "aliases": [
        "quecto prefix",
        "퀙토 단위 접두어"
      ],
      "kind": "individual",
      "summary": "SI 십진 접두어입니다. 기호 q, 배수 10^-30. 단위 기호는 대소문자를 구별합니다.",
      "sourceId": "nist.sp811",
      "locator": "Table 5: quecto",
      "validFrom": "2026-12-09",
      "validUntil": null
    }
  ],
  "propositions": [
    {
      "id": "measurement.base-class",
      "subject": "measurement.base",
      "predicate": "is_a",
      "object": "measurement.si",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "§4, classes of SI units",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.derived-class",
      "subject": "measurement.derived",
      "predicate": "is_a",
      "object": "measurement.si",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "§4, classes of SI units",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.meter-base",
      "subject": "measurement.meter",
      "predicate": "instance_of",
      "object": "measurement.base",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 1: meter",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.kilogram-base",
      "subject": "measurement.kilogram",
      "predicate": "instance_of",
      "object": "measurement.base",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 1: kilogram",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.second-base",
      "subject": "measurement.second",
      "predicate": "instance_of",
      "object": "measurement.base",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 1: second",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.ampere-base",
      "subject": "measurement.ampere",
      "predicate": "instance_of",
      "object": "measurement.base",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 1: ampere",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.kelvin-base",
      "subject": "measurement.kelvin",
      "predicate": "instance_of",
      "object": "measurement.base",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 1: kelvin",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.mole-base",
      "subject": "measurement.mole",
      "predicate": "instance_of",
      "object": "measurement.base",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 1: mole",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.candela-base",
      "subject": "measurement.candela",
      "predicate": "instance_of",
      "object": "measurement.base",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 1: candela",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.radian-derived",
      "subject": "measurement.radian",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 3: radian",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.steradian-derived",
      "subject": "measurement.steradian",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 3: steradian",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.hertz-derived",
      "subject": "measurement.hertz",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 3: hertz",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.newton-derived",
      "subject": "measurement.newton",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 3: newton unit",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.pascal-derived",
      "subject": "measurement.pascal",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 3: pascal unit",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.joule-derived",
      "subject": "measurement.joule",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 3: joule",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.watt-derived",
      "subject": "measurement.watt",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 3: watt",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.coulomb-derived",
      "subject": "measurement.coulomb",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 3: coulomb",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.volt-derived",
      "subject": "measurement.volt",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 3: volt",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.farad-derived",
      "subject": "measurement.farad",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 3: farad",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.ohm-derived",
      "subject": "measurement.ohm",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 3: ohm",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.siemens-derived",
      "subject": "measurement.siemens",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 3: siemens unit",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.weber-derived",
      "subject": "measurement.weber",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 3: weber unit",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.tesla-derived",
      "subject": "measurement.tesla",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 3: tesla unit",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.henry-derived",
      "subject": "measurement.henry",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 3: henry unit",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.celsius-derived",
      "subject": "measurement.celsius",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 3: degree celsius",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.lumen-derived",
      "subject": "measurement.lumen",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 3: lumen",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.lux-derived",
      "subject": "measurement.lux",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 3: lux",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.becquerel-derived",
      "subject": "measurement.becquerel",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 3: becquerel",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.gray-derived",
      "subject": "measurement.gray",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 3: gray unit",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.sievert-derived",
      "subject": "measurement.sievert",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 3: sievert",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.katal-derived",
      "subject": "measurement.katal",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 3: katal",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.area-derived",
      "subject": "measurement.area",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 2: square meter",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.volume-derived",
      "subject": "measurement.volume",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 2: cubic meter",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.velocity-derived",
      "subject": "measurement.velocity",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 2: meter per second",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.acceleration-derived",
      "subject": "measurement.acceleration",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 2: meter per second squared",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.wavenumber-derived",
      "subject": "measurement.wavenumber",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 2: reciprocal meter",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.density-derived",
      "subject": "measurement.density",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 2: kilogram per cubic meter",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.specificvolume-derived",
      "subject": "measurement.specificvolume",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 2: cubic meter per kilogram",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.currentdensity-derived",
      "subject": "measurement.currentdensity",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 2: ampere per square meter",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.fieldstrength-derived",
      "subject": "measurement.fieldstrength",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 2: ampere per meter",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.luminance-derived",
      "subject": "measurement.luminance",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 2: candela per square meter",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.concentration-derived",
      "subject": "measurement.concentration",
      "predicate": "instance_of",
      "object": "measurement.derived",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 2: mole per cubic meter",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.quetta-prefix",
      "subject": "measurement.quetta",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: quetta",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.ronna-prefix",
      "subject": "measurement.ronna",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: ronna",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.yotta-prefix",
      "subject": "measurement.yotta",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: yotta",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.zetta-prefix",
      "subject": "measurement.zetta",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: zetta",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.exa-prefix",
      "subject": "measurement.exa",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: exa",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.peta-prefix",
      "subject": "measurement.peta",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: peta",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.tera-prefix",
      "subject": "measurement.tera",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: tera",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.giga-prefix",
      "subject": "measurement.giga",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: giga",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.mega-prefix",
      "subject": "measurement.mega",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: mega",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.kilo-prefix",
      "subject": "measurement.kilo",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: kilo",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.hecto-prefix",
      "subject": "measurement.hecto",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: hecto",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.deka-prefix",
      "subject": "measurement.deka",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: deka",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.deci-prefix",
      "subject": "measurement.deci",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: deci",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.centi-prefix",
      "subject": "measurement.centi",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: centi",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.milli-prefix",
      "subject": "measurement.milli",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: milli",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.micro-prefix",
      "subject": "measurement.micro",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: micro",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.nano-prefix",
      "subject": "measurement.nano",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: nano",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.pico-prefix",
      "subject": "measurement.pico",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: pico",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.femto-prefix",
      "subject": "measurement.femto",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: femto",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.atto-prefix",
      "subject": "measurement.atto",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: atto",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.zepto-prefix",
      "subject": "measurement.zepto",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: zepto",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.yocto-prefix",
      "subject": "measurement.yocto",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: yocto",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.ronto-prefix",
      "subject": "measurement.ronto",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: ronto",
      "validFrom": "2026-12-09",
      "validUntil": null
    },
    {
      "id": "measurement.quecto-prefix",
      "subject": "measurement.quecto",
      "predicate": "instance_of",
      "object": "measurement.prefix",
      "polarity": "positive",
      "sourceId": "nist.sp811",
      "locator": "Table 5: quecto",
      "validFrom": "2026-12-09",
      "validUntil": null
    }
  ]
};
