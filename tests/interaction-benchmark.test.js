import test from 'node:test';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
test('interaction fixture predeclared expected actions and state',()=>{const r=JSON.parse(execFileSync(process.execPath,['scripts/benchmark-interaction.mjs'],{encoding:'utf8'}));assert.equal(r.passed,r.scenarios);assert.ok(r.turns>30);assert.ok(r.assertions>r.turns);});
