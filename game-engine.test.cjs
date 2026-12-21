"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { create } = require("./game-engine.js");

test("engine owns a round's participants, phases, briefing timer, and score", () => {
  const engine = create();
  const spelers = [{ punten: 0 }, { punten: 0 }];
  engine.setPlayers(spelers);
  engine.beginRound("sumo", spelers, 1000, 45000, 30000);

  assert.equal(engine.state.screen, "uitleg");
  assert.equal(engine.timeRemaining(2000), 44000);
  assert.equal(engine.shortenBriefing(2000), 5000);
  assert.equal(engine.startGame(4999), false);
  assert.equal(engine.startGame(5000), true);
  assert.equal(engine.state.screen, "spel");
  assert.equal(engine.state.startedAt, 5000);
  assert.equal(engine.timeRemaining(5000), 30000);
  assert.equal(engine.timeRemaining(35000), 0);

  assert.equal(engine.finishRound([spelers[0]], 9000), true);
  assert.equal(spelers[0].punten, 1);
  assert.equal(spelers[1].punten, 0);
  assert.equal(engine.state.screen, "einde");
  assert.equal(engine.state.endedAt, 9000);
});

test("engine records ties and supports game-specific score awards", () => {
  const engine = create();
  const spelers = [{ punten: 2 }, { punten: 1 }];
  engine.beginRound("keuken", spelers, 0);

  engine.finishRound(spelers, 100, { awardWinners: false, scoreDeltas: new Map([[spelers[0], 3], [spelers[1], 0]]) });
  assert.deepEqual(spelers.map(player => player.punten), [5, 1]);
  assert.deepEqual(engine.state.winners, spelers);
  assert.equal(spelers[1].punten, 1);
});

test("engine manages tournament progression, score resets, and returning to lobby", () => {
  const engine = create();
  const spelers = [{ punten: 4 }];
  engine.setPlayers(spelers);
  engine.beginRound("sumo", spelers, 0);
  assert.equal(engine.startTournament(["sumo", "bom"]), "sumo");
  assert.equal(engine.state.round, 1);
  assert.equal(engine.nextTournamentRound(), "bom");
  assert.equal(engine.nextTournamentRound(), null);

  engine.resetScores([...spelers, { punten: 9 }]);
  assert.equal(spelers[0].punten, 0);
  engine.toLobby();
  assert.equal(engine.state.screen, "lobby");
  assert.equal(engine.state.game, null);
  assert.deepEqual(engine.state.participants, []);
  assert.equal(engine.state.round, 0);
});

test("engine rejects invalid players, round participants, and scores", () => {
  const engine = create(2);
  assert.throws(() => engine.setPlayers([{}, {}, {}]), RangeError);
  assert.throws(() => engine.beginRound("sumo", [], 0), RangeError);
  engine.beginRound("sumo", [{ punten: 0 }], 0);
  assert.throws(() => engine.finishRound([{}], 1), RangeError);
  const [speler] = engine.state.participants;
  assert.throws(() => engine.finishRound([], 1, { scoreDeltas: new Map([[speler, 2], [{ punten: 0 }, NaN]]) }), RangeError);
  assert.equal(speler.punten, 0);
});
