import { Box, Button, Card, CardContent, Typography } from '@mui/material'
import { useRef, useState } from 'react'
import {
  getBidBalance,
  getPlayerStandings,
  getRoundDraftSummary,
  TRUMP_OPTIONS,
  TRUMP_SYMBOLS,
} from '../state/game'
import type { GameState, RoundDraftValue, TrumpSuit } from '../types/game'
import { NumericRoundField } from './NumericRoundField'

type UnifiedScorepadCardProps = {
  gameState: GameState
  showValidationErrors: boolean
  onTrumpChange: (trump: TrumpSuit) => void
  onBidChange: (playerIndex: number, value: RoundDraftValue) => void
  onTrickChange: (playerIndex: number, value: RoundDraftValue) => void
  onSaveRound: () => void
  onUndoLastRound: () => void
}

const getBidBalanceClass = (status: 'over' | 'under' | 'even'): string => {
  if (status === 'over') {
    return 'bid-balance-over'
  }

  if (status === 'under') {
    return 'bid-balance-under'
  }

  return 'bid-balance-even'
}

export function UnifiedScorepadCard({
  gameState,
  showValidationErrors,
  onTrumpChange,
  onBidChange,
  onTrickChange,
  onSaveRound,
  onUndoLastRound,
}: UnifiedScorepadCardProps) {
  const [sortByRank, setSortByRank] = useState(false)

  const isActive = gameState.status === 'active'
  const hasRounds = gameState.rounds.length > 0
  const maxRoundValue = gameState.currentRound
  const lastRound = hasRounds ? gameState.rounds[gameState.rounds.length - 1] : null

  const summary = getRoundDraftSummary(gameState)
  const standings = getPlayerStandings(gameState.players)
  const standingById = new Map(standings.map((entry) => [entry.id, entry]))

  const bidBalance = getBidBalance(gameState.currentRound, summary.totalBids)
  const enteredBidsCount = gameState.playerCount - summary.missingBidIndices.length

  const bidInputRefs = useRef<(HTMLInputElement | null)[]>([])
  const trickInputRefs = useRef<(HTMLInputElement | null)[]>([])
  const saveButtonRef = useRef<HTMLButtonElement | null>(null)

  const displayPlayers = sortByRank
    ? standings.map((entry) => ({
        player: gameState.players[entry.playerIndex],
        playerIndex: entry.playerIndex,
        standing: entry,
      }))
    : gameState.players.map((player, playerIndex) => ({
        player,
        playerIndex,
        standing: standingById.get(player.id)!,
      }))

  const focusNextField = (column: 'bids' | 'tricks', displayIndex: number) => {
    const refs = column === 'bids' ? bidInputRefs.current : trickInputRefs.current
    const nextInput = refs[displayIndex + 1]

    if (nextInput && !nextInput.disabled) {
      nextInput.focus()
      return
    }

    if (column === 'tricks' && saveButtonRef.current && !saveButtonRef.current.disabled) {
      saveButtonRef.current.focus()
      return
    }

    refs[displayIndex]?.blur()
  }

  const tricksStatusVariant = summary.isTricksTotalValid
    ? 'valid'
    : summary.tricksDelta > 0
      ? 'error'
      : 'warning'

  const tricksBadgeText = (() => {
    if (summary.isTricksTotalValid) {
      return 'Exact ✓'
    }

    if (summary.tricksDelta > 0) {
      return `+${summary.tricksDelta} over`
    }

    const remaining = summary.expectedTricks - summary.totalTricks

    if (summary.missingTrickIndices.length > 0 && remaining === 0) {
      return `${summary.missingTrickIndices.length} missing`
    }

    return `${remaining} left`
  })()

  return (
    <Card className="retro-card unified-scorepad-card">
      <CardContent>
        {/* Top Row: Round Title + One-Tap Trump Selector */}
        <Box className="scorepad-header">
          <Box className="scorepad-title-group">
            <Typography className="card-title scorepad-round-title" component="h2">
              Round {gameState.currentRound} of {gameState.roundCount}
            </Typography>
            <button
              type="button"
              className="sort-toggle-button"
              onClick={() => setSortByRank((prev) => !prev)}
            >
              {sortByRank ? 'Order: Rank ⇅' : 'Order: Table ⇅'}
            </button>
          </Box>

          <Box className="trump-segmented" role="group" aria-label="Select trump suit">
            {TRUMP_OPTIONS.map((trump) => {
              const selected = gameState.draft.trump === trump
              const isRed = trump === 'Hearts' || trump === 'Diamonds'
              return (
                <button
                  key={trump}
                  type="button"
                  aria-label={trump}
                  aria-pressed={selected}
                  title={trump}
                  disabled={!isActive}
                  onClick={() => onTrumpChange(trump)}
                  className={[
                    'trump-seg-btn',
                    selected ? 'trump-seg-btn-active' : '',
                    !selected && isRed ? 'trump-seg-btn-red' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {TRUMP_SYMBOLS[trump]}
                </button>
              )
            })}
          </Box>
        </Box>

        {/* Live 2-Pill Status Strip: Bid Over/Under + Tricks Check */}
        <Box className="scorepad-status-strip" role="status" aria-live="polite">
          <Box
            className={`status-pill ${enteredBidsCount > 0 ? getBidBalanceClass(bidBalance.status) : 'bid-balance-pending'}`}
          >
            <Box className="status-pill-top">
              <span className="status-pill-label">
                Bids {summary.totalBids}/{gameState.currentRound}
              </span>
              <span className="status-pill-badge">
                {enteredBidsCount === 0 ? 'Waiting' : bidBalance.label}
              </span>
            </Box>
            <span className="status-pill-sub">
              Rd − Bids = {bidBalance.roundMinusBids > 0 ? `+${bidBalance.roundMinusBids}` : bidBalance.roundMinusBids}
              {summary.missingBidIndices.length > 0 ? ` • ${summary.missingBidIndices.length} left` : ''}
            </span>
          </Box>

          <Box className={`status-pill status-pill-tricks-${tricksStatusVariant}`}>
            <Box className="status-pill-top">
              <span className="status-pill-label">
                Tricks {summary.totalTricks}/{summary.expectedTricks}
              </span>
              <span className="status-pill-badge">{tricksBadgeText}</span>
            </Box>
            <span className="status-pill-sub">
              {summary.isTricksTotalValid
                ? 'Ready to save round'
                : summary.missingTrickIndices.length > 0
                  ? `${summary.missingTrickIndices.length} ${summary.missingTrickIndices.length === 1 ? 'player' : 'players'} missing`
                  : `Must equal ${summary.expectedTricks}`}
            </span>
          </Box>
        </Box>

        {/* Unified Scorepad Table */}
        <Box className="scorepad-table" role="region" aria-label="Unified scorepad and round entry">
          <Box className="scorepad-grid-head" aria-hidden="true">
            <span className="col-rank">Rank</span>
            <span className="col-player">Player</span>
            <span className="col-score">Score</span>
            <span className="col-input">Bid</span>
            <span className="col-input">Tricks</span>
          </Box>

          <Box className="scorepad-rows">
            {displayPlayers.map(({ player, playerIndex, standing }, displayIndex) => {
              const isLeader = hasRounds && standing.rank === 1
              const isLastRow = displayIndex === displayPlayers.length - 1

              return (
                <Box
                  key={player.id}
                  className={`scorepad-row ${isLeader ? 'scorepad-row-leader' : ''}`}
                >
                  <Box className="col-rank scorepad-rank-cell">
                    <span className={`standings-rank ${isLeader ? 'standings-rank-first' : ''}`}>
                      {standing.rankLabel}
                    </span>
                  </Box>

                  <Box className="col-player scorepad-player-cell">
                    <Box className="scorepad-player-top">
                      <span
                        className={`standings-rank mobile-inline-rank ${isLeader ? 'standings-rank-first' : ''}`}
                      >
                        {standing.rankLabel}
                      </span>
                      <Typography className="scorepad-player-name" component="p">
                        {player.name}
                      </Typography>
                    </Box>
                    <Typography className="scorepad-player-meta" component="p">
                      <span className="mobile-inline-score">{player.totalScore} pts</span>
                      <span className="mobile-inline-sep"> • </span>
                      {isLeader
                        ? 'Lead'
                        : hasRounds && standing.pointsBehindLeader > 0
                          ? `-${standing.pointsBehindLeader}`
                          : 'Tied'}
                      {hasRounds ? ` • Last ${player.lastBid}/${player.lastTricks}` : ''}
                    </Typography>
                  </Box>

                  <Box className="col-score scorepad-score-cell">
                    <span className="scorepad-total-value">{player.totalScore}</span>
                  </Box>

                  <Box className="col-input scorepad-input-cell">
                    <NumericRoundField
                      label="Bid"
                      playerName={player.name}
                      value={gameState.draft.bids[playerIndex] ?? null}
                      maxValue={maxRoundValue}
                      onChange={(nextValue) => onBidChange(playerIndex, nextValue)}
                      onAdvance={() => focusNextField('bids', displayIndex)}
                      inputRef={(element) => {
                        bidInputRefs.current[displayIndex] = element
                      }}
                      enterKeyHint={isLastRow ? 'done' : 'next'}
                      showRequiredError={showValidationErrors}
                      disabled={!isActive}
                      compact
                    />
                  </Box>

                  <Box className="col-input scorepad-input-cell">
                    <NumericRoundField
                      label="Tricks"
                      playerName={player.name}
                      value={gameState.draft.tricks[playerIndex] ?? null}
                      maxValue={maxRoundValue}
                      onChange={(nextValue) => onTrickChange(playerIndex, nextValue)}
                      onAdvance={() => focusNextField('tricks', displayIndex)}
                      inputRef={(element) => {
                        trickInputRefs.current[displayIndex] = element
                      }}
                      enterKeyHint={isLastRow ? 'done' : 'next'}
                      showRequiredError={showValidationErrors}
                      disabled={!isActive}
                      compact
                    />
                  </Box>
                </Box>
              )
            })}
          </Box>
        </Box>

        {/* Bottom Action Row */}
        <Box className="scorepad-actions">
          {lastRound ? (
            <Button
              className="secondary-button scorepad-undo-btn"
              variant="outlined"
              onClick={onUndoLastRound}
            >
              Undo Rd {lastRound.roundNumber}
            </Button>
          ) : null}
          <Button
            ref={saveButtonRef}
            className="primary-button scorepad-save-btn"
            variant="contained"
            onClick={onSaveRound}
            disabled={!isActive}
          >
            Save Round {gameState.currentRound}
          </Button>
        </Box>
      </CardContent>
    </Card>
  )
}
