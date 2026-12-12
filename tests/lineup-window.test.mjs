import test from 'node:test';
import assert from 'node:assert/strict';
import {lineupOpen} from '../src/lib/lineup-window.mjs';
test('lineup deadline is inclusive, independent of local time',()=>{
 const start=Date.parse('2026-12-12T20:00:00+02:00');
 const deadline=Date.parse('2026-12-12T16:00:00Z');
 assert.equal(lineupOpen(start,deadline-1),true);
 for(const time of [deadline,deadline+1,start-5400000,start]) assert.equal(lineupOpen(start,time),false);
 assert.equal(lineupOpen(NaN,deadline),false);
});
