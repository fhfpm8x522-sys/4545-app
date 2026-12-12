import {test} from "node:test";
import assert from "node:assert/strict";
import {uniquePlayers,playerKey} from "../src/lib/player-identity.mjs";
test("reviewed duplicate providers keep a single canonical player within each club",()=>{
 for (const [a,b,id] of [["761889201","3460693488","ff6cefd8-a61f-48dd-928a-a92ceb75fc85"],["520098203","2441102800","86d7d064-3138-4905-88f6-f16eb67f0793"]]){
 const p={goal_api_id:a,club_id:"a"},q={id,goal_api_id:b,club_id:"a"};
 assert.equal(playerKey(p),id);
 assert.deepEqual(uniquePlayers([p,q]),[q]);
 assert.equal(uniquePlayers([p,{...q,club_id:"b"}]).length,2);
 }
});
