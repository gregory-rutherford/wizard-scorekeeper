import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  createInitialGameState,
  formatTrumpSuit,
  getBidBalance,
  getPlayerStandings,
  getPostGameStats,
  getRoundDraftSummary,
  normalizeGameState,
  rematchGame,
  setDraftTrump,
  setDraftValue,
  shouldAutoAdvanceRoundInput,
  startGame,
  submitRound,
  undoLastRound,
  updatePastRound,
} from '../src/state/game.ts'
import type { GameState } from '../src/types/game.ts'

const createActiveGameAtRound = (round: number): GameState => {
  const started = startGame(createInitialGameState())

  return {
    ...started,
    currentRound: round,
    draft: {
      trump: 'Hearts',
      bids: [null, null, null, null],
      tricks: [null, null, null, null],
    },
  }
}

describe('Round draft state and round-number substitution prevention', () => {
  it('initializes new active rounds with empty (null) bids and tricks instead of 0', () => {
    const started = startGame(createInitialGameState())

    assert.deepEqual(started.draft.bids, [null, null, null, null])
    assert.deepEqual(started.draft.tricks, [null, null, null, null])
  })

  it('preserves legacy numeric draft entries (including 0) when normalizing stored state', () => {
    const started = createActiveGameAtRound(8)
    const legacy = normalizeGameState({
      ...started,
      draft: {
        trump: 'Spades',
        bids: [0, 2, null, 3],
        tricks: [1, 0, 4, 3],
      },
    })

    assert.deepEqual(legacy.draft.bids, [0, 2, null, 3])
    assert.deepEqual(legacy.draft.tricks, [1, 0, 4, 3])
  })

  it('rejects out-of-range bid or trick values instead of silently substituting the round number', () => {
    const round8 = createActiveGameAtRound(8)
    const afterValid = setDraftValue(round8, 'bids', 0, 2)
    assert.equal(afterValid.draft.bids[0], 2)

    const afterTooHigh = setDraftValue(afterValid, 'bids', 0, 20)
    assert.equal(afterTooHigh.draft.bids[0], 2)

    const afterTooHighTrick = setDraftValue(afterValid, 'tricks', 1, 9)
    assert.equal(afterTooHighTrick.draft.tricks[1], null)

    const afterNegative = setDraftValue(afterValid, 'bids', 0, -1)
    assert.equal(afterNegative.draft.bids[0], 2)

    const afterCleared = setDraftValue(afterValid, 'bids', 0, null)
    assert.equal(afterCleared.draft.bids[0], null)
  })
})

describe('Column auto-advance rules across single-digit and two-digit rounds', () => {
  it('auto-advances immediately for every valid digit in rounds 1 through 9', () => {
    for (let round = 1; round <= 9; round += 1) {
      for (let value = 0; value <= round; value += 1) {
        assert.equal(shouldAutoAdvanceRoundInput(value, round), true, `round ${round}, value ${value}`)
      }
      assert.equal(shouldAutoAdvanceRoundInput(round + 1, round), false)
    }
  })

  it('waits on ambiguous first digit 1 in rounds 10 through 19 and advances on unambiguous entries', () => {
    assert.equal(shouldAutoAdvanceRoundInput(0, 12), true)
    assert.equal(shouldAutoAdvanceRoundInput(1, 12), false)
    assert.equal(shouldAutoAdvanceRoundInput(2, 12), true)
    assert.equal(shouldAutoAdvanceRoundInput(9, 12), true)
    assert.equal(shouldAutoAdvanceRoundInput(10, 12), true)
    assert.equal(shouldAutoAdvanceRoundInput(12, 12), true)
    assert.equal(shouldAutoAdvanceRoundInput(13, 12), false)
  })

  it('waits on ambiguous first digits 1 and 2 in round 20 and advances on 0, 3..9, and 10..20', () => {
    assert.equal(shouldAutoAdvanceRoundInput(0, 20), true)
    assert.equal(shouldAutoAdvanceRoundInput(1, 20), false)
    assert.equal(shouldAutoAdvanceRoundInput(2, 20), false)
    assert.equal(shouldAutoAdvanceRoundInput(3, 20), true)
    assert.equal(shouldAutoAdvanceRoundInput(15, 20), true)
    assert.equal(shouldAutoAdvanceRoundInput(20, 20), true)
    assert.equal(shouldAutoAdvanceRoundInput(21, 20), false)
  })
})

describe('Tricks total verification and strict round submission', () => {
  it('flags missing bids and missing tricks and blocks submission', () => {
    let state = createActiveGameAtRound(8)
    state = setDraftValue(state, 'bids', 0, 2)
    state = setDraftValue(state, 'bids', 1, 2)
    state = setDraftValue(state, 'bids', 2, 2)
    // Player 4 bid missing
    state = setDraftValue(state, 'tricks', 0, 8)
    // Players 2-4 tricks missing even though tricks sum already equals 8

    const summary = getRoundDraftSummary(state)
    assert.deepEqual(summary.missingBidNames, ['Player 4'])
    assert.deepEqual(summary.missingTrickNames, ['Player 2', 'Player 3', 'Player 4'])
    assert.equal(summary.totalTricks, 8)
    assert.equal(summary.isTricksTotalValid, false)
    assert.equal(summary.canSubmitRound, false)

    const unchanged = submitRound(state)
    assert.equal(unchanged.currentRound, 8)
    assert.equal(unchanged.rounds.length, 0)
  })

  it('strictly blocks submission when tricks sum does not match the current round', () => {
    const round8 = createActiveGameAtRound(8)
    const underCounted: GameState = {
      ...round8,
      draft: {
        trump: 'Hearts',
        bids: [2, 2, 2, 2],
        tricks: [2, 2, 2, 1],
      },
    }

    const underSummary = getRoundDraftSummary(underCounted)
    assert.equal(underSummary.totalTricks, 7)
    assert.equal(underSummary.tricksDelta, -1)
    assert.equal(underSummary.isTricksTotalValid, false)
    assert.equal(underSummary.canSubmitRound, false)
    assert.equal(submitRound(underCounted).currentRound, 8)

    const overCounted: GameState = {
      ...round8,
      draft: {
        trump: 'Hearts',
        bids: [2, 2, 2, 2],
        tricks: [3, 2, 2, 2],
      },
    }

    const overSummary = getRoundDraftSummary(overCounted)
    assert.equal(overSummary.totalTricks, 9)
    assert.equal(overSummary.tricksDelta, 1)
    assert.equal(overSummary.isTricksTotalValid, false)
    assert.equal(overSummary.canSubmitRound, false)
    assert.equal(submitRound(overCounted).currentRound, 8)
  })

  it('submits round, updates scores, and resets next round draft to nulls when all entries are valid', () => {
    const round8 = createActiveGameAtRound(8)
    const validRound: GameState = {
      ...round8,
      draft: {
        trump: 'Hearts',
        bids: [2, 0, 3, 2],
        tricks: [2, 0, 4, 2],
      },
    }

    const summary = getRoundDraftSummary(validRound)
    assert.equal(summary.hasMissingEntries, false)
    assert.equal(summary.isTricksTotalValid, true)
    assert.equal(summary.canSubmitRound, true)

    const next = submitRound(validRound)
    assert.equal(next.currentRound, 9)
    assert.equal(next.rounds.length, 1)
    assert.equal(next.rounds[0].trump, 'Hearts')
    assert.deepEqual(next.rounds[0].scores, [40, 20, -10, 40])
    assert.deepEqual(next.draft.bids, [null, null, null, null])
    assert.deepEqual(next.draft.tricks, [null, null, null, null])
  })
})

describe('Trump tracking, formatting, and storage normalization', () => {
  it('stores selected trump in draft state and records it in round history on submit', () => {
    let state = createActiveGameAtRound(1)
    state = setDraftTrump(state, 'Diamonds')
    assert.equal(state.draft.trump, 'Diamonds')

    state = setDraftValue(state, 'bids', 0, 1)
    state = setDraftValue(state, 'bids', 1, 0)
    state = setDraftValue(state, 'bids', 2, 0)
    state = setDraftValue(state, 'bids', 3, 0)
    state = setDraftValue(state, 'tricks', 0, 1)
    state = setDraftValue(state, 'tricks', 1, 0)
    state = setDraftValue(state, 'tricks', 2, 0)
    state = setDraftValue(state, 'tricks', 3, 0)

    const afterRound1 = submitRound(state)
    assert.equal(afterRound1.rounds.length, 1)
    assert.equal(afterRound1.rounds[0].roundNumber, 1)
    assert.equal(afterRound1.rounds[0].trump, 'Diamonds')

    const rehydrated = normalizeGameState(JSON.parse(JSON.stringify(afterRound1)))
    assert.equal(rehydrated.rounds[0].trump, 'Diamonds')
    assert.equal(formatTrumpSuit('Hearts'), '♥ Hearts')
    assert.equal(formatTrumpSuit('No Trump'), 'No Trump')
  })
})

describe('Bid over/under balance, standings, rewind/edit, and post-game stats', () => {
  it('computes overbid, underbid, and even bid balances', () => {
    const over = getBidBalance(2, 3)
    assert.equal(over.status, 'over')
    assert.equal(over.roundMinusBids, -1)
    assert.equal(over.label, '1 overbid')
    assert.equal(over.shortDelta, '+1')

    const under = getBidBalance(5, 3)
    assert.equal(under.status, 'under')
    assert.equal(under.roundMinusBids, 2)
    assert.equal(under.label, '2 underbid')
    assert.equal(under.shortDelta, '-2')

    const even = getBidBalance(4, 4)
    assert.equal(even.status, 'even')
    assert.equal(even.roundMinusBids, 0)
    assert.equal(even.label, 'Even')
  })

  it('ranks player standings with tie-aware labels and points behind leader', () => {
    const started = startGame(createInitialGameState())
    const players = started.players.map((player, index) => ({
      ...player,
      totalScore: [50, 80, 80, 20][index],
    }))

    const standings = getPlayerStandings(players)
    assert.deepEqual(
      standings.map((s) => ({ name: s.name, rankLabel: s.rankLabel, behind: s.pointsBehindLeader })),
      [
        { name: 'Player 2', rankLabel: 'T-1st', behind: 0 },
        { name: 'Player 3', rankLabel: 'T-1st', behind: 0 },
        { name: 'Player 1', rankLabel: '3rd', behind: 30 },
        { name: 'Player 4', rankLabel: '4th', behind: 60 },
      ],
    )
  })

  it('supports undoing the last round and editing an earlier round in place with score recalculation', () => {
    let state = startGame(createInitialGameState())
    // Round 1: Player 1 bids 1/1 (+30), others 0/0 (+20)
    state = setDraftTrump(state, 'Hearts')
    state = setDraftValue(state, 'bids', 0, 1)
    state = setDraftValue(state, 'bids', 1, 0)
    state = setDraftValue(state, 'bids', 2, 0)
    state = setDraftValue(state, 'bids', 3, 0)
    state = setDraftValue(state, 'tricks', 0, 1)
    state = setDraftValue(state, 'tricks', 1, 0)
    state = setDraftValue(state, 'tricks', 2, 0)
    state = setDraftValue(state, 'tricks', 3, 0)
    state = submitRound(state)

    // Round 2: Player 2 bids 2/2 (+40), others 0/0 (+20)
    state = setDraftTrump(state, 'Clubs')
    state = setDraftValue(state, 'bids', 0, 0)
    state = setDraftValue(state, 'bids', 1, 2)
    state = setDraftValue(state, 'bids', 2, 0)
    state = setDraftValue(state, 'bids', 3, 0)
    state = setDraftValue(state, 'tricks', 0, 0)
    state = setDraftValue(state, 'tricks', 1, 2)
    state = setDraftValue(state, 'tricks', 2, 0)
    state = setDraftValue(state, 'tricks', 3, 0)
    state = submitRound(state)

    assert.equal(state.currentRound, 3)
    assert.deepEqual(state.players.map((p) => p.totalScore), [50, 60, 40, 40])

    // Edit Round 1 in place: suppose Player 1 actually bid 0 (missed by 1 -> -10 instead of +30)
    const edited = updatePastRound(state, 1, {
      trump: 'Diamonds',
      bids: [0, 0, 0, 0],
      tricks: [1, 0, 0, 0],
    })
    assert.equal(edited.rounds.length, 2)
    assert.equal(edited.rounds[0].trump, 'Diamonds')
    assert.deepEqual(edited.players.map((p) => p.totalScore), [10, 60, 40, 40])

    // Reject invalid edit where tricks don't sum to round 1
    const rejectedEdit = updatePastRound(edited, 1, {
      trump: 'Spades',
      bids: [0, 0, 0, 0],
      tricks: [1, 1, 0, 0],
    })
    assert.equal(rejectedEdit.rounds[0].trump, 'Diamonds')

    // Undo Round 2 -> restores Round 2 into draft and rolls totals back to Round 1 only
    const undone = undoLastRound(edited)
    assert.equal(undone.status, 'active')
    assert.equal(undone.currentRound, 2)
    assert.equal(undone.rounds.length, 1)
    assert.equal(undone.draft.trump, 'Clubs')
    assert.deepEqual(undone.draft.bids, [0, 2, 0, 0])
    assert.deepEqual(undone.draft.tricks, [0, 2, 0, 0])
    assert.deepEqual(undone.players.map((p) => p.totalScore), [-10, 20, 20, 20])
  })

  it('computes post-game podium, awards, undo from completed state, and rematch with same players', () => {
    let state = startGame({
      ...createInitialGameState(),
      playerCount: 2,
      roundCount: 2,
      playerNames: ['Alice', 'Bob'],
    })

    // Round 1: Alice 1/1 (+30), Bob 0/0 (+20)
    state = setDraftValue(state, 'bids', 0, 1)
    state = setDraftValue(state, 'bids', 1, 0)
    state = setDraftValue(state, 'tricks', 0, 1)
    state = setDraftValue(state, 'tricks', 1, 0)
    state = submitRound(state)

    // Round 2: Alice 2/2 (+40), Bob 1/0 (-10)
    state = setDraftValue(state, 'bids', 0, 2)
    state = setDraftValue(state, 'bids', 1, 1)
    state = setDraftValue(state, 'tricks', 0, 2)
    state = setDraftValue(state, 'tricks', 1, 0)
    state = submitRound(state)

    assert.equal(state.status, 'complete')

    const stats = getPostGameStats(state)
    assert.equal(stats.totalRoundsPlayed, 2)
    assert.equal(stats.standings[0].name, 'Alice')
    assert.equal(stats.standings[0].totalScore, 70)
    assert.equal(stats.standings[1].name, 'Bob')
    assert.equal(stats.standings[1].totalScore, 10)

    const awardMap = new Map(stats.awards.map((award) => [award.id, award]))
    assert.equal(awardMap.get('most-accurate')?.winnerText, 'Alice')
    assert.equal(awardMap.get('longest-streak')?.winnerText, 'Alice')
    assert.equal(awardMap.get('biggest-round')?.winnerText, 'Alice')
    assert.equal(awardMap.get('roughest-round')?.winnerText, 'Bob')
    assert.equal(awardMap.get('zero-bid-hero')?.winnerText, 'Bob')

    // Undo final round reopens active game on Round 2
    const reopened = undoLastRound(state)
    assert.equal(reopened.status, 'active')
    assert.equal(reopened.currentRound, 2)

    // Rematch preserves player names and round count
    const rematch = rematchGame(state)
    assert.equal(rematch.status, 'active')
    assert.equal(rematch.currentRound, 1)
    assert.equal(rematch.rounds.length, 0)
    assert.deepEqual(rematch.players.map((p) => p.name), ['Alice', 'Bob'])
    assert.deepEqual(rematch.players.map((p) => p.totalScore), [0, 0])
  })
})
