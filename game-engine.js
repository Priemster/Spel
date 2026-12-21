(function (root, factory) {
  const engine = factory();
  if (typeof module === "object" && module.exports) module.exports = engine;
  else root.GameEngine = engine;
})(globalThis, function () {
  "use strict";

  function create(maxPlayers = 15) {
    if (!Number.isInteger(maxPlayers) || maxPlayers < 1) throw new RangeError("Ongeldig maximumaantal spelers");

    const state = {
      players: [],
      participants: [],
      game: null,
      screen: "lobby",
      startedAt: 0,
      deadline: 0,
      durationMs: 0,
      endedAt: 0,
      winners: [],
      title: "",
      tournament: [],
      round: 0
    };

    const finite = value => Number.isFinite(value) && value >= 0;
    const requireTime = value => {
      if (!finite(value)) throw new RangeError("Ongeldig tijdstip");
    };

    return {
      state,
      setPlayers(players) {
        if (!Array.isArray(players) || players.length > maxPlayers) throw new RangeError("Ongeldige spelerslijst");
        state.players = players;
      },
      resetScores(players = state.players) {
        for (const player of players) player.punten = 0;
      },
      beginRound(game, participants, now, briefingMs = 45000, durationMs = 0) {
        requireTime(now);
        if (typeof game !== "string" || !game || !Array.isArray(participants) || !participants.length ||
          participants.length > maxPlayers || !finite(briefingMs) || !finite(durationMs)) {
          throw new RangeError("Ongeldige ronde");
        }
        state.game = game;
        state.participants = [...participants];
        state.screen = "uitleg";
        state.startedAt = 0;
        state.deadline = now + briefingMs;
        state.durationMs = durationMs;
        state.endedAt = 0;
        state.winners = [];
        state.title = "";
      },
      shortenBriefing(now, countdownMs = 3000) {
        requireTime(now);
        if (!finite(countdownMs)) throw new RangeError("Ongeldige afteltijd");
        if (state.screen === "uitleg") state.deadline = Math.min(state.deadline, now + countdownMs);
        return state.deadline;
      },
      startGame(now) {
        requireTime(now);
        if (state.screen !== "uitleg" || now < state.deadline) return false;
        state.screen = "spel";
        state.startedAt = now;
        state.deadline = state.durationMs ? now + state.durationMs : 0;
        return true;
      },
      finishRound(winners, now, { title = "", scoreDeltas = null, awardWinners = true } = {}) {
        requireTime(now);
        if (state.screen === "einde") return false;
        if (!Array.isArray(winners) || winners.some(player => !state.participants.includes(player))) {
          throw new RangeError("Ongeldige rondewinnaars");
        }
        if (scoreDeltas != null && !(scoreDeltas instanceof Map)) throw new TypeError("scoreDeltas moet een Map zijn");

        if (scoreDeltas) {
          for (const [player, delta] of scoreDeltas) {
            if (!state.participants.includes(player) || !Number.isFinite(delta)) throw new RangeError("Ongeldige scorewijziging");
          }
          for (const [player, delta] of scoreDeltas) player.punten += delta;
        } else if (awardWinners && (title || winners.length === 1)) {
          for (const player of winners) player.punten++;
        }

        state.screen = "einde";
        state.endedAt = now;
        state.deadline = 0;
        state.durationMs = 0;
        state.winners = [...winners];
        state.title = title;
        return true;
      },
      startTournament(games) {
        if (!Array.isArray(games) || !games.length || games.some(game => typeof game !== "string" || !game)) {
          throw new RangeError("Ongeldige toernooirondes");
        }
        state.tournament = [...games];
        state.round = 1;
        return state.tournament[0];
      },
      nextTournamentRound() {
        if (!state.round || state.round >= state.tournament.length) return null;
        state.round++;
        return state.tournament[state.round - 1];
      },
      toLobby() {
        state.game = null;
        state.participants = [];
        state.screen = "lobby";
        state.startedAt = 0;
        state.deadline = 0;
        state.durationMs = 0;
        state.endedAt = 0;
        state.winners = [];
        state.title = "";
        state.tournament = [];
        state.round = 0;
      },
      timeRemaining(now) {
        requireTime(now);
        return state.deadline ? Math.max(0, state.deadline - now) : null;
      }
    };
  }

  return { create };
});
