import test from 'node:test';
import assert from 'node:assert/strict';
import {runKnowledgeBenchmark} from '../scripts/benchmark-knowledge.mjs';
test('knowledge: 40 frozen developer-authored lookup, proof and withholding cases pass',()=>{const r=runKnowledgeBenchmark();assert.equal(r.independentHumanReview,'not-performed');assert.equal(r.summary.total,40);assert.equal(r.summary.errors,0);assert.equal(r.summary.gate,true,JSON.stringify(r.rows.filter(x=>!x.passed)));});
