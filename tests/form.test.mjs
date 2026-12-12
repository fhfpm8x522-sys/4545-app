import test from 'node:test';
import assert from 'node:assert/strict';
import {recentForm} from '../src/lib/form.mjs';
test('five finished matches, newest first, relative to the club',()=>{
 const game=(home_score,away_score,status='finished')=>({home_score,away_score,status,home_club_id:'a',away_club_id:'b'});
 const games=[game(2,0,'live'),game(null,0),game(0,0),game(1,0),game(2,0),game(1,1),game(0,1),game(1,2)];
 assert.deepEqual(recentForm(games,'a'),['ת','נ','נ','ת','ה']);
 assert.deepEqual(recentForm(games,'b'),['ת','ה','ה','ת','נ']);
 assert.deepEqual(recentForm(games,'c'),[]);
});
