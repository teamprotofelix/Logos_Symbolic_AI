# Contributing to LOGOS-01

## PR workflow
1. Open an issue describing a capability gap, expected behavior and counterexamples. Never include private conversation data without consent.
2. Fork, create a branch, modify a narrowly scoped module; no runtime LLM calls. AI-generated code requires the same human review as handwritten code.
3. Add regression tests for valid and invalid inputs, ambiguity, and previous capabilities. Run `npm run build`, `npm test` and `npm run check`. Commit the generated `dist/app.js` and `index.html` along with source changes. For UI changes verify desktop and mobile browsers.
4. Submit PR with evidence, changed modules, known limitations, and before/after example. Maintainers review knowledge accuracy, source licensing, rule conflicts, privacy, execution limits, and compatibility. Do not merge automatically.
5. Update module/release versions when appropriate. The deployed main branch becomes the new public capability set.

## Knowledge module contract
Add data to `src/modules/knowledge.js`, or create a new JS module exporting a list and explicitly combine it in `registry.js`. Example:
```js
export const biology = [{
 id: 'biology-cell', title: '세포', aliases: ['세포','cell'],
 category: '과학', answer: '세포는 생물의 기본 구조 및 기능 단위입니다.',
 related: []
}];
```
Use unique stable IDs and normalized aliases. Prefer short accurate definitions, cite reliable sources in the PR (future schema will carry citations). No unsupported claims or copyrighted copied passages.

## Reasoning module contract
Export `run(input, ctx)` returning null for no match, or `{text, rule, trace, module, confidence}`. Optional `topic`, `related`, `unknown`, `proposal`. Rules must not infer beyond evidence. The current registry is ordered, so test priority/ambiguity explicitly. `confidence` is a categorical origin (`derived`, `curated`, `rule`, `unknown`), not a probability. Keep functions pure except the dedicated memory rule, bounded, deterministic, and free of networking/dynamic code evaluation. Module IDs must be unique. Register the actual source path and version. Add tests using `new Engine().respond(...)`.

## Review gates
- Data accuracy, source provenance and copyright; no secrets or private data.
- No automatic self-modifying code, user-supplied executable code, or unreviewed downloads.
- No `eval`, `new Function`, unsafe DOM interpolation, or hidden external calls.
- Rule priority changes require adversarial regression cases. A missing fact is unknown, not false.
- CI passing is necessary but not sufficient; use branch protection, require human review, and avoid executing untrusted PR code with secrets.

## Local and hosted compatibility
The committed `dist/app.js` is generated from `src/app.js` and its dependencies. Never edit it manually. The generated `index.html` contains CSS and the same bundle with SHA-256 CSP hashes; edit `index.template.html`, `style.css`, and `src/`, not the generated HTML. The small dependency-free packer supports single-line relative named imports and named declaration exports (const/let/var/function/class), without circular imports, dynamic imports, default exports or live mutable cross-module bindings. If a future PR needs broader ES-module syntax, migrate to a maintained bundler and preserve classic-script output and file:// compatibility. CI rejects stale bundles. Test index.html by double-click and through HTTP when possible.

For everyday conversation, add reviewed phrase groups in `src/modules/smalltalk.js`. Exact normalized matches avoid intercepting unrelated questions. Include context, collision and unknown-input tests.

### Korean daily conversation (v0.1.2)

Add vocabulary in `src/modules/korean-lexicon.js`; add anchored patterns and typed follow-up states in `src/modules/korean-conversation.js`. Keep reports distinct from questions. Only recognize registered vocabulary, and return null for unsupported sentences. Test both affirmative and negative follow-ups, polite and casual forms, context expiry, and collisions with knowledge and math. User statements are session context, not published training data. Run `npm run build`, `npm test`, `npm run check`. See `docs/KOREAN_CONVERSATION.md`.

### Korean foundations (v0.1.3)
Add explicit phrase families and bounded full-sentence grammar to `src/modules/korean-foundations.js`. Test all phrases, meal question variants, known/unknown boundaries, and context collisions. Theme code is in `src/ui/theme.js`. Build both generated entrypoints and commit them.


### Evidence-grounded knowledge packs (v0.2.2)

New source-linked knowledge belongs in `src/knowledge/packs/`. Follow the [knowledge pack schema, source and rights policy](docs/KNOWLEDGE_PACKS.md). Never convert a user memory, a prose explanation, or a missing fact into a public proposition. Register typed statements only with a reviewed source locator, polarity and review period; preserve ambiguity and conflicts, and increment pack versions. The source digest identifies authored local content, not external authentication. Review all new labels, then run `npm run benchmark:knowledge`, `npm test`, `npm run test:evaluation`, `npm run build`, `npm run check` and Chromium CI. Do not hand-edit `dist/app.js` or generated `index.html`.

## Collaborative governance (v0.2.6)

Use the contribution issue/PR templates and [governance policy](docs/GOVERNANCE.md). Validate only public/synthetic JSON. A digest or self-declared review is not authentication. Require authorized independent human review of sources, rights, conflicts, actual final diff, test results and rollback; no automatic application/merge. Run `npm run build`, `npm run manifest:write`, `npm test`, `npm run test:evaluation`, `npm run check`, and actual Chromium CI. Review changes to the release manifest instead of blindly regenerating it. Do not paste private data or credentials in an issue; contact maintainers privately for incidents. Branch protection/rulesets and release tags require separate authorized configuration.
