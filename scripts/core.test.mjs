import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { allLessons,puzzles,worlds,isAnswer } from '../src/content.ts';
import { accuracy,beginner,claimMoves,claimReason,classify,endReason,explain,fallback,levels,makeGame } from '../src/chess.ts';
import { initial,rewardGame } from '../src/store.ts';
function verify(task,seen = new Set()) {
  const game = new Chess(task.fen);
  assert.ok(game.moves().length,task.fen);
  const reversed = new Chess(task.fen.replace(/ [wb] /, game.turn()==='w'?' b ':' w ').replace(/ [a-h][36] /,' - '));
  assert.equal(reversed.inCheck(),false,`Other king already checked: ${task.fen}`);
  assert.ok(task.answer.length);
  for (const move of task.answer) {
    assert.equal(isAnswer(task,move),true,`${task.fen} ${move}`);
    game.move(move);
    if (task.replies?.[move]) {
      game.move(task.replies[move]);
      verify(task.continuations[game.fen()],seen);
      game.undo();
    }
    game.undo();
  }
  assert.equal(isAnswer(task,'a1a1'),false);
  seen.add(task.fen);
}
for (const lesson of allLessons) test(`Lesson ${lesson.id}`,()=>lesson.tasks.forEach(task=>verify(task)));
for (const puzzle of puzzles) test(`Puzzle ${puzzle.id}`,()=>verify(puzzle.task));
for (const [i,world] of worlds.entries()) test(`Adventure world ${i+1}`,()=>{
  verify(world.trial);
  assert.ok(allLessons.some(l=>l.id===world.lesson));
  assert.ok(makeGame(world.start??'',[]).moves().length);
});
test('Checkmate, stalemate, repetitions, insufficient material, 50-move rule',()=>{
  assert.equal(endReason(makeGame('', ['f2f3','e7e5','g2g4','d8h4'])),'b');
  assert.equal(endReason(new Chess('7k/8/5KQ1/8/8/8/8/8 b - - 0 1')),'stalemate');
  const cycle=['g1f3','g8f6','f3g1','f6g8'];
  assert.equal(claimReason(makeGame('', [...cycle,...cycle])),'repetition');
  assert.equal(endReason(makeGame('', [...cycle,...cycle])),'');
  assert.equal(endReason(makeGame('', [...cycle,...cycle,...cycle,...cycle])),'fivefold');
  assert.equal(claimMoves(makeGame('', [...cycle,...cycle.slice(0,3)]))[0].move.lan,'f6g8');
  assert.equal(endReason(new Chess('7k/8/5K2/8/8/8/8/8 w - - 0 1')),'material');
  assert.equal(claimReason(new Chess('7k/8/5K2/8/8/8/8/R7 w - - 100 70')),'fifty');
  assert.equal(endReason(new Chess('7k/8/5K2/8/8/8/8/R7 w - - 150 90')),'seventy-five');
});
test('Special moves appear in saved replay and undo exactly',()=>{
  for(const id of ['castle','passing','promote']) {
    const task = allLessons.find(l=>l.id===id).tasks[0];
    const game=makeGame(task.fen,[task.answer[0]]);
    assert.equal(game.history().length,1);
    game.undo();
    assert.equal(game.fen(), task.fen);
  }
});
test('The first four difficulty levels can choose legal deliberate inaccuracies',()=>{
  const game = new Chess();
  for(let level=0;level<4;level++) {
    const answer = beginner(game,level,()=>.05);
    assert.ok(game.move(answer));game.undo();
    assert.equal(beginner(game,level,()=>.99),undefined);
  }
  assert.equal(new Set(levels.map(l=>l.depth)).size,9);
  assert.ok(game.move(fallback(game,()=>0).lan));
});
test('Mentor detects an actual legal recapture and explains in both languages',()=>{
  const fen = '3r3k/8/8/8/8/3Q4/8/K7 w - - 0 1';
  assert.match(explain(fen,'d3d4','ru'),/Rxd4/);
  assert.match(explain(fen,'d3d4','en'),/Rxd4/);
});
test('Accuracy and move categories are consistent',()=>{
  assert.equal(accuracy([0,0]),100);
  assert.equal(accuracy([260]),37);
  assert.equal(accuracy([]),null);
  assert.deepEqual([20,21,85,86,200,201].map(classify),[0,1,1,2,2,3]);
});
test('Rewards are idempotent and boss victories unlock a world',()=>{
  const game = {id:'test',mode:'bot',boss:0,start:'',moves:[],human:'w',level:0,time:0,clock:[0,0]};
  const won = rewardGame(initial,game,'w',{});
  assert.deepEqual(won.worlds,[0]);
  assert.equal(won.wins,1);
  assert.equal(won.xp,90);
  assert.deepEqual(rewardGame(won,game,'w',{}),won);
});


test('Mate in two and three are forced against every defense',()=>{
  function canMate(g, depth) {
    if (g.isCheckmate()) return g.turn()==='b';
    if (depth===0 || g.isStalemate() || g.isInsufficientMaterial()) return false;
    const possible = g.moves({verbose:true});
    const attempt = (m) => {g.move(m);const wins = canMate(g,depth-1);g.undo();return wins;};
    return g.turn()==='w' ? possible.some(attempt) : possible.every(attempt);
  }
  for (const [id,plies] of [['mate2',3],['mate3',5]]) {
    const task = allLessons.find(l=>l.id===id).tasks[0];
    assert.ok(!canMate(new Chess(task.fen),plies-2));
    for (const answer of task.answer) {
      const game=new Chess(task.fen);game.move(answer);
      assert.ok(canMate(game,plies-1),answer);
    }
  }
});

test('Mentor detects en passant after a double pawn push',()=>{
  const fen = '4k3/8/8/8/3p4/8/4P3/4K3 w - - 0 1';
  assert.match(explain(fen,'e2e4','ru'),/dxe3/);
});
