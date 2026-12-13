import test from 'node:test';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
test('interaction fixture predeclared expected actions and state',()=>{const r=JSON.parse(execFileSync(process.execPath,['scripts/benchmark-interaction.mjs'],{encoding:'utf8'}));assert.equal(r.passed,r.scenarios);assert.ok(r.scenarios>=300);assert.equal(r.duplicateScenarios,0);assert.ok(r.multiTurnScenarios>150);assert.ok(r.turns>r.scenarios);assert.equal(r.policyChecks,r.policyPasses);assert.equal(r.passedAssertions,r.assertions);assert.ok(r.injectedOperations>=20);for(const [area,minimum] of Object.entries(r.minimumCasesByArea)){assert.ok(r.areas[area].total>=minimum,area);assert.equal(r.areas[area].passed,r.areas[area].total,area);}});
