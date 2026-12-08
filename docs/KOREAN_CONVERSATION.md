# Korean daily conversation · v0.1.2

## Model

No model weights or API calls. Existing 140 exact smalltalk expressions remain. A new grammar recognizes bounded Korean sentence patterns, captures lexical slots, and selects deterministic response templates. The lexicon has 123 aliases: food 39, hobby 39, place 22, activity 23. Aliases can map to the same canonical term. A Hangul final-consonant check chooses 을/를 and other pairs. It is not a general morphological analyzer.

Priority: explicit memory/learning proposal → recognized contextual reply → legacy exact smalltalk → Korean grammar → system dialogue/math/logic → knowledge → unknown. Typed follow-up state lives in the last result and is replaced by the next response. New chat clears context; persistent explicit memory stays separate. An unrelated question normally clears context. Existing explain command preserves the previous result by design.

## Example conversations

- 너는 점심 먹었어? → 아니 → 김치찌개
- 밥 먹었어? → 응 → 김밥 → 맛있었어
- 너는 취미가 뭐야? → 골프예요 → 매주 해
- 저는 점심에 김밥을 먹었어요 → 맛있었어
- 오늘 날씨 어때? → 비가 와
- 지금 집에 있어 → 운동할 거야
- 오늘 일 많았어 / 너무 졸려 / 내일 운동할 거야
- 지금 몇 시야? / 오늘 무슨 요일이야? (device clock)

## PR workflow

1. Extend the vocabulary and/or add anchored patterns with stable rule IDs.
2. Specify slot type, response composition and allowed follow-up states.
3. Test polite/casual variants, unknown words, question vs report, context reset and unrelated technical questions. Avoid broad catch-all regex patterns.
4. Build the classic JS bundle, run regression tests, review and merge the PR.

## Boundaries

No external weather, calendar or live location access. No autonomous learning or actual feelings. Casual Korean can be ambiguous (especially omitted subjects and punctuation); the engine makes limited conventional interpretations. Compound sentences, spelling errors, slang, arbitrary lexical items and unrestricted grammar are not generally supported. Existing exact rules have priority except recognized follow-up replies. Responses use polite Korean; unrestricted style adaptation is not implemented. No conversation is uploaded automatically.

## v0.1.3: Foundation curriculum

The separate `korean-foundations.js` module adds 46 intent families, over 500 distinct normalized phrases, and reusable complete-sentence grammar for identity, name, age, activity, greetings, thanks, location, hobbies, and meals. Existing smalltalk and Korean slot parsing keep their precedence; new context replies run before unrelated smalltalk. Test all dictionary entries and compositional variants. The curated list is intentionally not a universal morphological parser. An unrecognized sentence still returns unknown, and may be saved as a local learning proposal.

Examples: `너는 누구니?`, `안녕하세요...`, `점심은 뭐 먹었니?` → `김밥` → `맛있었어`, `안녕하세요. 너는 누구니?`.
