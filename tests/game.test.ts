import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  createInitialGameState,
  formatTrumpSuit,
  getRoundDraftSummary,
  normalizeGameState,
  setDraftTrump,
  setDraftValue,
  shouldAutoAdvanceRoundInput,
  startGame,
  submitRound,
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
