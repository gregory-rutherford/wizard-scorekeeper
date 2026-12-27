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

export const rematchGame = (state: GameState): GameState => {
  const normalizedState = normalizeGameState(state)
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

export const autoPlayRound = (state: GameState, random: () => number = Math.random): GameState => {
  const normalizedState = normalizeGameState(state)

  if (normalizedState.status !== 'active') {
    return normalizedState
  }

  const tricks = Array.from({ length: normalizedState.playerCount }, () => 0)
  for (let card = 0; card < normalizedState.currentRound; card += 1) {
    const winnerIndex = Math.min(
      normalizedState.playerCount - 1,
      Math.floor(random() * normalizedState.playerCount),
    )
    tricks[winnerIndex] += 1
  }

  const bids = tricks.map((trickCount) => {
    if (random() < 0.6) {
      return trickCount
    }

    const offset = random() < 0.5 ? 1 : -1
    return clamp(trickCount + offset, 0, normalizedState.currentRound)
  })

  const trump = TRUMP_OPTIONS[Math.min(TRUMP_OPTIONS.length - 1, Math.floor(random() * TRUMP_OPTIONS.length))]

  return submitRound({
    ...normalizedState,
    draft: {
      trump,
      bids,
      tricks,
    },
  })
}

export const formatOrdinal = (rank: number): string => {
  const mod100 = rank % 100
  if (mod100 >= 11 && mod100 <= 13) {
    return `${rank}th`
  }

  switch (rank % 10) {
    case 1:
      return `${rank}st`
    case 2:
      return `${rank}nd`
    case 3:
      return `${rank}rd`
    default:
      return `${rank}th`
  }
}

export type BidBalanceInfo = {
  roundNumber: number
  totalBids: number
  delta: number // totalBids - roundNumber (+ means overbid, - means underbid)
  roundMinusBids: number // roundNumber - totalBids
  status: 'over' | 'under' | 'even'
  label: string
  shortDelta: string
}

export const getBidBalance = (roundNumber: number, totalBids: number): BidBalanceInfo => {
  const delta = totalBids - roundNumber
  const roundMinusBids = roundNumber - totalBids

  if (delta > 0) {
    return {
      roundNumber,
      totalBids,
      delta,
      roundMinusBids,
      status: 'over',
      label: `${delta} overbid`,
      shortDelta: `+${delta}`,
    }
  }

  if (delta < 0) {
    return {
      roundNumber,
      totalBids,
      delta,
      roundMinusBids,
      status: 'under',
      label: `${Math.abs(delta)} underbid`,
      shortDelta: `${delta}`,
    }
  }

  return {
    roundNumber,
    totalBids,
    delta: 0,
    roundMinusBids: 0,
    status: 'even',
    label: 'Even',
    shortDelta: 'Even',
  }
}

export type PlayerStanding = {
  playerIndex: number
  id: string
  name: string
  totalScore: number
  rank: number
  isTied: boolean
  rankLabel: string
  pointsBehindLeader: number
}

export const getPlayerStandings = (players: PlayerScore[]): PlayerStanding[] => {
  if (players.length === 0) {
    return []
  }

  const indexed = players.map((player, playerIndex) => ({
    playerIndex,
    id: player.id,
    name: player.name,
    totalScore: player.totalScore,
  }))

  indexed.sort((a, b) => b.totalScore - a.totalScore || a.playerIndex - b.playerIndex)

  const scoreCounts = new Map<number, number>()
  for (const entry of indexed) {
    scoreCounts.set(entry.totalScore, (scoreCounts.get(entry.totalScore) ?? 0) + 1)
  }

  const topScore = indexed[0].totalScore
  let currentRank = 1

  return indexed.map((entry, index) => {
    if (index > 0 && entry.totalScore < indexed[index - 1].totalScore) {
      currentRank = index + 1
    }

    const isTied = (scoreCounts.get(entry.totalScore) ?? 0) > 1

    return {
      ...entry,
      rank: currentRank,
      isTied,
      rankLabel: `${isTied ? 'T-' : ''}${formatOrdinal(currentRank)}`,
      pointsBehindLeader: topScore - entry.totalScore,
    }
  })
}

const recomputePlayersFromRounds = (players: PlayerScore[], rounds: RoundRecord[]): PlayerScore[] => {
  const lastRound = rounds.length > 0 ? rounds[rounds.length - 1] : null

  return players.map((player, index) => {
    const totalScore = rounds.reduce((sum, round) => sum + (round.scores[index] ?? 0), 0)

    return {
      ...player,
      totalScore,
      lastBid: lastRound ? (lastRound.bids[index] ?? 0) : 0,
      lastTricks: lastRound ? (lastRound.tricks[index] ?? 0) : 0,
      lastScore: lastRound ? (lastRound.scores[index] ?? 0) : 0,
    }
  })
}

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

export const validateRoundDraft = (
  draft: RoundDraft,
  playerCount: number,
  expectedTricks: number,
  playerNames: string[],
  isActive = true,
): RoundDraftSummary => {
  const missingBidIndices: number[] = []
  const missingTrickIndices: number[] = []
  const missingBidNames: string[] = []
  const missingTrickNames: string[] = []

  let totalBids = 0
  let totalTricks = 0

  for (let index = 0; index < playerCount; index += 1) {
    const playerName = playerNames[index] ?? `Player ${index + 1}`
    const bid = draft.bids[index] ?? null
    const tricks = draft.tricks[index] ?? null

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
  const canSubmitRound = isActive && !hasMissingEntries && isTricksTotalValid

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

export const getRoundDraftSummary = (state: GameState): RoundDraftSummary => {
  const normalizedState = normalizeGameState(state)
  const names = Array.from(
    { length: normalizedState.playerCount },
    (_, index) => normalizedState.players[index]?.name ?? normalizedState.playerNames[index] ?? `Player ${index + 1}`,
  )

  return validateRoundDraft(
    normalizedState.draft,
    normalizedState.playerCount,
    normalizedState.currentRound,
    names,
    normalizedState.status === 'active',
  )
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

  const roundRecord: RoundRecord = {
    roundNumber: normalizedState.currentRound,
    trump: normalizedState.draft.trump,
    bids,
    tricks,
    scores,
  }

  const updatedRounds = [...normalizedState.rounds, roundRecord]
  const updatedPlayers = recomputePlayersFromRounds(normalizedState.players, updatedRounds)
  const nextRound = normalizedState.currentRound + 1
  const complete = nextRound > normalizedState.roundCount

  return {
    ...normalizedState,
    status: complete ? 'complete' : 'active',
    currentRound: complete ? normalizedState.roundCount : nextRound,
    players: updatedPlayers,
    rounds: updatedRounds,
    draft: createEmptyRoundDraft(normalizedState.playerCount),
  }
}

export const undoLastRound = (state: GameState): GameState => {
  const normalizedState = normalizeGameState(state)

  if ((normalizedState.status !== 'active' && normalizedState.status !== 'complete') || normalizedState.rounds.length === 0) {
    return normalizedState
  }

  const lastRound = normalizedState.rounds[normalizedState.rounds.length - 1]
  const remainingRounds = normalizedState.rounds.slice(0, -1)
  const updatedPlayers = recomputePlayersFromRounds(normalizedState.players, remainingRounds)

  return {
    ...normalizedState,
    status: 'active',
    currentRound: lastRound.roundNumber,
    players: updatedPlayers,
    rounds: remainingRounds,
    draft: {
      trump: lastRound.trump,
      bids: Array.from({ length: normalizedState.playerCount }, (_, index) => lastRound.bids[index] ?? 0),
      tricks: Array.from({ length: normalizedState.playerCount }, (_, index) => lastRound.tricks[index] ?? 0),
    },
  }
}

export const updatePastRound = (state: GameState, roundNumber: number, draft: RoundDraft): GameState => {
  const normalizedState = normalizeGameState(state)

  if (normalizedState.status !== 'active' && normalizedState.status !== 'complete') {
    return normalizedState
  }

  const roundIndex = normalizedState.rounds.findIndex((round) => round.roundNumber === roundNumber)

  if (roundIndex === -1) {
    return normalizedState
  }

  const names = normalizedState.players.map((player) => player.name)
  const summary = validateRoundDraft(draft, normalizedState.playerCount, roundNumber, names, true)

  if (!summary.canSubmitRound) {
    return normalizedState
  }

  const bids = draft.bids.slice(0, normalizedState.playerCount).map((value) => value ?? 0)
  const tricks = draft.tricks.slice(0, normalizedState.playerCount).map((value) => value ?? 0)

  const hasInvalidRange = bids.some((v) => !Number.isInteger(v) || v < 0 || v > roundNumber)
    || tricks.some((v) => !Number.isInteger(v) || v < 0 || v > roundNumber)

  if (hasInvalidRange) {
    return normalizedState
  }

  const scores = bids.map((bid, index) => calculateRoundScore(bid, tricks[index] ?? 0))

  const updatedRound: RoundRecord = {
    roundNumber,
    trump: isTrumpSuit(draft.trump) ? draft.trump : normalizedState.rounds[roundIndex].trump,
    bids,
    tricks,
    scores,
  }

  const updatedRounds = normalizedState.rounds.map((round, index) => (index === roundIndex ? updatedRound : round))
  const updatedPlayers = recomputePlayersFromRounds(normalizedState.players, updatedRounds)

  return {
    ...normalizedState,
    players: updatedPlayers,
    rounds: updatedRounds,
  }
}

export type PostGameAward = {
  id: string
  title: string
  winnerText: string
  detail: string
}

export type PostGameStats = {
  standings: PlayerStanding[]
  awards: PostGameAward[]
  totalRoundsPlayed: number
}

const formatWinnerNames = (names: string[]): string => {
  if (names.length === 0) {
    return ''
  }

  if (names.length === 1) {
    return names[0]
  }

  if (names.length === 2) {
    return `${names[0]} & ${names[1]}`
  }

  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`
}

export const getPostGameStats = (state: GameState): PostGameStats => {
  const normalizedState = normalizeGameState(state)
  const standings = getPlayerStandings(normalizedState.players)
  const totalRoundsPlayed = normalizedState.rounds.length
  const awards: PostGameAward[] = []

  if (normalizedState.players.length === 0 || totalRoundsPlayed === 0) {
    return { standings, awards, totalRoundsPlayed }
  }

  const playerMetrics = normalizedState.players.map((player, playerIndex) => {
    let exactBids = 0
    let currentStreak = 0
    let longestHitStreak = 0
    let zeroBidHits = 0
    let bestScore = -Infinity
    let bestRoundNumber = 1
    let worstScore = Infinity
    let worstRoundNumber = 1

    for (const round of normalizedState.rounds) {
      const bid = round.bids[playerIndex] ?? 0
      const tricks = round.tricks[playerIndex] ?? 0
      const score = round.scores[playerIndex] ?? 0

      if (bid === tricks) {
        exactBids += 1
        currentStreak += 1
        if (currentStreak > longestHitStreak) {
          longestHitStreak = currentStreak
        }
        if (bid === 0) {
          zeroBidHits += 1
        }
      } else {
        currentStreak = 0
      }

      if (score > bestScore) {
        bestScore = score
        bestRoundNumber = round.roundNumber
      }

      if (score < worstScore) {
        worstScore = score
        worstRoundNumber = round.roundNumber
      }
    }

    return {
      name: player.name,
      exactBids,
      accuracyPct: Math.round((exactBids / totalRoundsPlayed) * 100),
      longestHitStreak,
      zeroBidHits,
      bestScore,
      bestRoundNumber,
      worstScore,
      worstRoundNumber,
    }
  })

  // Most Accurate
  const maxExactBids = Math.max(...playerMetrics.map((metric) => metric.exactBids))
  if (maxExactBids > 0) {
    const winners = playerMetrics.filter((metric) => metric.exactBids === maxExactBids)
    const pct = winners[0].accuracyPct
    awards.push({
      id: 'most-accurate',
      title: 'Most Accurate',
      winnerText: formatWinnerNames(winners.map((w) => w.name)),
      detail: `${maxExactBids}/${totalRoundsPlayed} exact bids (${pct}%)`,
    })
  }

  // Longest Hit Streak
  const maxStreak = Math.max(...playerMetrics.map((metric) => metric.longestHitStreak))
  if (maxStreak >= 2) {
    const winners = playerMetrics.filter((metric) => metric.longestHitStreak === maxStreak)
    awards.push({
      id: 'longest-streak',
      title: 'Longest Streak',
      winnerText: formatWinnerNames(winners.map((w) => w.name)),
      detail: `${maxStreak} exact rounds in a row`,
    })
  }

  // Biggest Round
  const maxBestScore = Math.max(...playerMetrics.map((metric) => metric.bestScore))
  if (Number.isFinite(maxBestScore)) {
    const winners = playerMetrics.filter((metric) => metric.bestScore === maxBestScore)
    const roundRef = winners.length === 1 ? ` in Rd ${winners[0].bestRoundNumber}` : ''
    awards.push({
      id: 'biggest-round',
      title: 'Biggest Round',
      winnerText: formatWinnerNames(winners.map((w) => w.name)),
      detail: `${maxBestScore >= 0 ? `+${maxBestScore}` : maxBestScore} pts${roundRef}`,
    })
  }

  // Roughest Round
  const minWorstScore = Math.min(...playerMetrics.map((metric) => metric.worstScore))
  if (Number.isFinite(minWorstScore) && minWorstScore < 0) {
    const winners = playerMetrics.filter((metric) => metric.worstScore === minWorstScore)
    const roundRef = winners.length === 1 ? ` in Rd ${winners[0].worstRoundNumber}` : ''
    awards.push({
      id: 'roughest-round',
      title: 'Roughest Round',
      winnerText: formatWinnerNames(winners.map((w) => w.name)),
      detail: `${minWorstScore} pts${roundRef}`,
    })
  }

  // Zero-Bid Hero
  const maxZeroHits = Math.max(...playerMetrics.map((metric) => metric.zeroBidHits))
  if (maxZeroHits > 0) {
    const winners = playerMetrics.filter((metric) => metric.zeroBidHits === maxZeroHits)
    awards.push({
      id: 'zero-bid-hero',
      title: 'Zero-Bid Hero',
      winnerText: formatWinnerNames(winners.map((w) => w.name)),
      detail: `${maxZeroHits} perfect zero ${maxZeroHits === 1 ? 'bid' : 'bids'}`,
    })
  }

  return {
    standings,
    awards,
    totalRoundsPlayed,
  }
}