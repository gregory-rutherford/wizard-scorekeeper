import { atomWithStorage } from 'jotai/utils'
import type { GameState, PlayerScore, RoundDraft, RoundDraftValue, RoundRecord, TrumpSuit } from '../types/game.ts'

export const MIN_PLAYERS = 2
export const MAX_PLAYERS = 8
export const MIN_ROUNDS = 1
export const MAX_ROUNDS = 20

export const STANDARD_ROUND_COUNTS: Record<number, number> = {
  3: 20,
  4: 15,
  5: 12,
  6: 10,
}

export const TRUMP_OPTIONS: TrumpSuit[] = ['Spades', 'Hearts', 'Diamonds', 'Clubs', 'No Trump']

export const TRUMP_SYMBOLS: Record<TrumpSuit, string> = {
  Spades: '♠',
  Hearts: '♥',
  Diamonds: '♦',
  Clubs: '♣',
  'No Trump': 'NT',
}

export const isTrumpSuit = (value: unknown): value is TrumpSuit =>
  typeof value === 'string' && TRUMP_OPTIONS.includes(value as TrumpSuit)

export const formatTrumpSuit = (trump: TrumpSuit): string =>
  trump === 'No Trump' ? 'No Trump' : `${TRUMP_SYMBOLS[trump]} ${trump}`

const storageKey = 'wizard-scorekeeper.game-state'

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export const getStandardRoundCount = (playerCount: number): number | undefined =>
  STANDARD_ROUND_COUNTS[playerCount]

const normalizePlayerName = (name: string, index: number) => {
  const trimmedName = name.trim()

  return trimmedName.length > 0 ? trimmedName : `Player ${index + 1}`
}

export const createSetupPlayerNames = (playerCount: number): string[] =>
  Array.from({ length: playerCount }, (_, index) => `Player ${index + 1}`)

export const resizePlayerNames = (playerNames: string[], playerCount: number): string[] =>
  Array.from({ length: playerCount }, (_, index) => playerNames[index] ?? `Player ${index + 1}`)

export const createPlayers = (playerCount: number): PlayerScore[] =>
  Array.from({ length: playerCount }, (_, index) => ({
    id: `player-${index + 1}`,
    name: `Player ${index + 1}`,
    totalScore: 0,
    lastBid: 0,
    lastTricks: 0,
    lastScore: 0,
  }))

export const createPlayersFromNames = (playerNames: string[]): PlayerScore[] =>
  playerNames.map((name, index) => ({
    id: `player-${index + 1}`,
    name: normalizePlayerName(name, index),
    totalScore: 0,
    lastBid: 0,
    lastTricks: 0,
    lastScore: 0,
  }))

const normalizeDraftValues = (
  values: unknown,
  playerCount: number,
  maxValue: number,
): RoundDraftValue[] =>
  Array.from({ length: playerCount }, (_, index) => {
    if (!Array.isArray(values)) {
      return null
    }

    const entry = values[index]

    if (typeof entry === 'number' && Number.isInteger(entry) && entry >= 0) {
      return clamp(entry, 0, maxValue)
    }

    return null
  })

export const createEmptyRoundDraft = (playerCount: number): RoundDraft => ({
  trump: 'Spades',
  bids: Array.from({ length: playerCount }, () => null),
  tricks: Array.from({ length: playerCount }, () => null),
})

export const createInitialGameState = (): GameState => ({
  status: 'setup',
  playerCount: 4,
  roundCount: 15,
  currentRound: 1,
  playerNames: createSetupPlayerNames(4),
  players: [],
  rounds: [],
  draft: createEmptyRoundDraft(4),
})

export const normalizeGameState = (state: Partial<GameState> | undefined): GameState => {
  const fallback = createInitialGameState()

  if (!state) {
    return fallback
  }

  const playerCount = clamp(state.playerCount ?? fallback.playerCount, MIN_PLAYERS, MAX_PLAYERS)
  const playerNames = resizePlayerNames(state.playerNames ?? createSetupPlayerNames(playerCount), playerCount)
  const standardRoundCount = getStandardRoundCount(playerCount)
  const roundCount = clamp(
    standardRoundCount ?? state.roundCount ?? fallback.roundCount,
    MIN_ROUNDS,
    MAX_ROUNDS,
  )
  const currentRound = clamp(state.currentRound ?? fallback.currentRound, 1, roundCount)

  const normalizedRounds: RoundRecord[] = Array.isArray(state.rounds)
    ? state.rounds.map((round, index) => ({
        roundNumber:
          typeof round?.roundNumber === 'number' && Number.isInteger(round.roundNumber)
            ? round.roundNumber
            : index + 1,
        trump: isTrumpSuit(round?.trump) ? round.trump : fallback.draft.trump,
        bids: Array.isArray(round?.bids) ? round.bids.slice(0, playerCount) : [],
        tricks: Array.isArray(round?.tricks) ? round.tricks.slice(0, playerCount) : [],
        scores: Array.isArray(round?.scores) ? round.scores.slice(0, playerCount) : [],
      }))
    : []

  return {
    status: state.status ?? fallback.status,
    playerCount,
    roundCount,
    currentRound,
    playerNames,
    players: Array.isArray(state.players) ? state.players : [],
    rounds: normalizedRounds,
    draft: {
      trump: isTrumpSuit(state.draft?.trump) ? state.draft.trump : fallback.draft.trump,
      bids: normalizeDraftValues(state.draft?.bids, playerCount, currentRound),
      tricks: normalizeDraftValues(state.draft?.tricks, playerCount, currentRound),
    },
  }
}

export const gameStateAtom = atomWithStorage<GameState>(storageKey, createInitialGameState())

export const setPlayerCount = (state: GameState, nextPlayerCount: number): GameState => {
  const normalizedState = normalizeGameState(state)

  if (normalizedState.status !== 'setup') {
    return normalizedState
  }

  const playerCount = clamp(nextPlayerCount, MIN_PLAYERS, MAX_PLAYERS)
  const standardRoundCount = getStandardRoundCount(playerCount)

  return {
    ...normalizedState,
    playerCount,
    playerNames: resizePlayerNames(normalizedState.playerNames, playerCount),
    roundCount: standardRoundCount ?? normalizedState.roundCount,
    draft: createEmptyRoundDraft(playerCount),
  }
}

export const setRoundCount = (state: GameState, nextRoundCount: number): GameState => {
  const normalizedState = normalizeGameState(state)

  if (normalizedState.status !== 'setup') {
    return normalizedState
  }

  const standardRoundCount = getStandardRoundCount(normalizedState.playerCount)

  if (standardRoundCount !== undefined) {
    return {
      ...normalizedState,
      roundCount: standardRoundCount,
    }
  }

  return {
    ...normalizedState,
    roundCount: clamp(nextRoundCount, MIN_ROUNDS, MAX_ROUNDS),
  }
}

export const setPlayerName = (state: GameState, playerIndex: number, nextName: string): GameState => {
  const normalizedState = normalizeGameState(state)

  if (normalizedState.status !== 'setup') {
    return normalizedState
  }

  const playerNames = [...normalizedState.playerNames]
  playerNames[playerIndex] = nextName

  return {
    ...normalizedState,
    playerNames,
  }
}

export const startGame = (state: GameState): GameState => {
  const normalizedState = normalizeGameState(state)

  if (normalizedState.status !== 'setup') {
    return normalizedState
  }

  const players = createPlayersFromNames(normalizedState.playerNames)

  return {
    ...normalizedState,
    status: 'active',
    currentRound: 1,
    players,
    rounds: [],
    draft: createEmptyRoundDraft(normalizedState.playerCount),
  }
}

export const resetGame = (): GameState => createInitialGameState()

export const setDraftTrump = (state: GameState, trump: TrumpSuit): GameState => {
  const normalizedState = normalizeGameState(state)

  if (normalizedState.status !== 'active' && normalizedState.status !== 'complete') {
    return normalizedState
  }

  return {
    ...normalizedState,
    draft: {
      ...normalizedState.draft,
      trump,
    },
  }
}

export const shouldAutoAdvanceRoundInput = (parsedValue: number, maxValue: number): boolean => {
  if (!Number.isInteger(parsedValue) || parsedValue < 0 || parsedValue > maxValue) {
    return false
  }

  return parsedValue === 0 || parsedValue * 10 > maxValue
}

export type RoundDraftSummary = {
  expectedTricks: number
  totalBids: number
  totalTricks: number
  missingBidIndices: number[]
  missingTrickIndices: number[]
  missingBidNames: string[]
  missingTrickNames: string[]
  hasMissingEntries: boolean
  tricksDelta: number
  isTricksTotalValid: boolean
  canSubmitRound: boolean
}

export const getRoundDraftSummary = (state: GameState): RoundDraftSummary => {
  const normalizedState = normalizeGameState(state)
  const expectedTricks = normalizedState.currentRound
  const missingBidIndices: number[] = []
  const missingTrickIndices: number[] = []
  const missingBidNames: string[] = []
  const missingTrickNames: string[] = []

  let totalBids = 0
  let totalTricks = 0

  for (let index = 0; index < normalizedState.playerCount; index += 1) {
    const playerName = normalizedState.players[index]?.name ?? normalizedState.playerNames[index] ?? `Player ${index + 1}`
    const bid = normalizedState.draft.bids[index] ?? null
    const tricks = normalizedState.draft.tricks[index] ?? null

    if (bid === null) {
      missingBidIndices.push(index)
      missingBidNames.push(playerName)
    } else {
      totalBids += bid
    }

    if (tricks === null) {
      missingTrickIndices.push(index)
      missingTrickNames.push(playerName)
    } else {
      totalTricks += tricks
    }
  }

  const hasMissingEntries = missingBidIndices.length > 0 || missingTrickIndices.length > 0
  const tricksDelta = totalTricks - expectedTricks
  const isTricksTotalValid = missingTrickIndices.length === 0 && totalTricks === expectedTricks
  const canSubmitRound = normalizedState.status === 'active' && !hasMissingEntries && isTricksTotalValid

  return {
    expectedTricks,
    totalBids,
    totalTricks,
    missingBidIndices,
    missingTrickIndices,
    missingBidNames,
    missingTrickNames,
    hasMissingEntries,
    tricksDelta,
    isTricksTotalValid,
    canSubmitRound,
  }
}

export const setDraftValue = (
  state: GameState,
  field: 'bids' | 'tricks',
  playerIndex: number,
  nextValue: RoundDraftValue,
): GameState => {
  const normalizedState = normalizeGameState(state)

  if (normalizedState.status !== 'active') {
    return normalizedState
  }

  if (playerIndex < 0 || playerIndex >= normalizedState.playerCount) {
    return normalizedState
  }

  const maxValue = normalizedState.currentRound

  if (nextValue !== null && (!Number.isInteger(nextValue) || nextValue < 0 || nextValue > maxValue)) {
    return normalizedState
  }

  const values = [...normalizedState.draft[field]]
  values[playerIndex] = nextValue

  return {
    ...normalizedState,
    draft: {
      ...normalizedState.draft,
      [field]: values,
    },
  }
}

export const calculateRoundScore = (bid: number, tricks: number): number => {
  const exactMatchBonus = 20 + bid * 10
  const penalty = Math.abs(bid - tricks) * 10

  return bid === tricks ? exactMatchBonus : -penalty
}

export const submitRound = (state: GameState): GameState => {
  const normalizedState = normalizeGameState(state)
  const summary = getRoundDraftSummary(normalizedState)

  if (!summary.canSubmitRound) {
    return normalizedState
  }

  const bids = normalizedState.draft.bids.slice(0, normalizedState.playerCount).map((value) => value ?? 0)
  const tricks = normalizedState.draft.tricks.slice(0, normalizedState.playerCount).map((value) => value ?? 0)
  const scores = bids.map((bid, index) => calculateRoundScore(bid, tricks[index] ?? 0))

  const updatedPlayers = normalizedState.players.map((player, index) => ({
    ...player,
    lastBid: bids[index] ?? 0,
    lastTricks: tricks[index] ?? 0,
    lastScore: scores[index] ?? 0,
    totalScore: player.totalScore + (scores[index] ?? 0),
  }))

  const roundRecord: RoundRecord = {
    roundNumber: normalizedState.currentRound,
    trump: normalizedState.draft.trump,
    bids,
    tricks,
    scores,
  }

  const nextRound = normalizedState.currentRound + 1
  const complete = nextRound > normalizedState.roundCount

  return {
    ...normalizedState,
    status: complete ? 'complete' : 'active',
    currentRound: complete ? normalizedState.roundCount : nextRound,
    players: updatedPlayers,
    rounds: [...normalizedState.rounds, roundRecord],
    draft: createEmptyRoundDraft(normalizedState.playerCount),
  }
}