import { Box, Button, Card, CardContent, Chip, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { formatTrumpSuit, getBidBalance, getRoundDraftSummary, TRUMP_SYMBOLS } from '../state/game'
import type { GameState, RoundRecord, TrumpSuit } from '../types/game'

type ScoreboardCardProps = {
  gameState: GameState
  onEditRound: (round: RoundRecord) => void
}

const getTrumpToneClass = (trump: TrumpSuit): string => {
  if (trump === 'Hearts' || trump === 'Diamonds') {
    return 'trump-tone-red'
  }

  if (trump === 'No Trump') {
    return 'trump-tone-none'
  }

  return 'trump-tone-black'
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

export function ScoreboardCard({ gameState, onEditRound }: ScoreboardCardProps) {
  const isActive = gameState.status === 'active'
  const lastRound = gameState.rounds.length > 0 ? gameState.rounds[gameState.rounds.length - 1] : null
  const draftSummary = getRoundDraftSummary(gameState)
  const currentBidBalance = getBidBalance(gameState.currentRound, draftSummary.totalBids)
  const enteredBidsCount = gameState.playerCount - draftSummary.missingBidIndices.length

  return (
    <Card className="retro-card scoreboard-card">
      <CardContent>
        <Box className="card-header-row">
          <div>
            <Typography className="section-label" variant="overline" component="p">
              Scoreboard
            </Typography>
            <Typography className="card-title" component="h2">
              Running totals
            </Typography>
          </div>
          {isActive ? (
            <Chip
              className={`trump-chip ${getTrumpToneClass(gameState.draft.trump)}`}
              label={`Rd ${gameState.currentRound} Trump: ${formatTrumpSuit(gameState.draft.trump)}`}
            />
          ) : lastRound ? (
            <Chip
              className={`trump-chip ${getTrumpToneClass(lastRound.trump)}`}
              label={`Final Trump: ${formatTrumpSuit(lastRound.trump)}`}
            />
          ) : null}
        </Box>

        {gameState.players.length > 0 ? (
          <>
            <div className="scoreboard-table-wrap">
              <Table className="scoreboard-table" size="small" aria-label="Wizard scoreboard">
                <TableHead>
                  <TableRow>
                    <TableCell>Player</TableCell>
                    <TableCell align="right">Total</TableCell>
                    <TableCell align="right">Last bid</TableCell>
                    <TableCell align="right">Last tricks</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {gameState.players.map((player) => (
                    <TableRow key={player.id}>
                      <TableCell component="th" scope="row">
                        {player.name}
                      </TableCell>
                      <TableCell align="right">{player.totalScore}</TableCell>
                      <TableCell align="right">{player.lastBid}</TableCell>
                      <TableCell align="right">{player.lastTricks}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {isActive ? (
              <Box
                className={`bid-balance-box ${enteredBidsCount > 0 ? getBidBalanceClass(currentBidBalance.status) : 'bid-balance-pending'}`}
                role="status"
                aria-live="polite"
              >
                <Box className="bid-balance-header">
                  <Typography className="bid-balance-title" component="p">
                    Round {gameState.currentRound} Bid Balance
                  </Typography>
                  <span
                    className={`bid-balance-badge ${enteredBidsCount > 0 ? getBidBalanceClass(currentBidBalance.status) : ''}`}
                  >
                    {enteredBidsCount === 0 ? 'Waiting for bids' : currentBidBalance.label}
                  </span>
                </Box>
                <Typography className="bid-balance-meta" component="p">
                  {gameState.currentRound} {gameState.currentRound === 1 ? 'card' : 'cards'} dealt •{' '}
                  {draftSummary.totalBids} total {draftSummary.totalBids === 1 ? 'bid' : 'bids'} • Round − Bids ={' '}
                  <strong>{currentBidBalance.roundMinusBids > 0 ? `+${currentBidBalance.roundMinusBids}` : currentBidBalance.roundMinusBids}</strong>
                  {draftSummary.missingBidIndices.length > 0
                    ? ` (${draftSummary.missingBidIndices.length} ${draftSummary.missingBidIndices.length === 1 ? 'bid' : 'bids'} left to enter)`
                    : ''}
                </Typography>
              </Box>
            ) : null}

            <Box className="round-history-section">
              <Typography className="history-heading" component="h3">
                Round history
              </Typography>

              {gameState.rounds.length > 0 ? (
                <div className="scoreboard-table-wrap round-history-table-wrap">
                  <Table className="scoreboard-table round-history-table" size="small" aria-label="Round history">
                    <TableHead>
                      <TableRow>
                        <TableCell>Rd</TableCell>
                        <TableCell>Trump</TableCell>
                        <TableCell>Bids</TableCell>
                        {gameState.players.map((player) => (
                          <TableCell key={player.id} align="right">
                            {player.name}
                          </TableCell>
                        ))}
                        <TableCell align="right">Fix</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {gameState.rounds.map((round) => {
                        const roundBidSum = round.bids.reduce((sum, bid) => sum + (bid ?? 0), 0)
                        const bidBalance = getBidBalance(round.roundNumber, roundBidSum)

                        return (
                          <TableRow key={`round-${round.roundNumber}`}>
                            <TableCell component="th" scope="row">
                              {round.roundNumber}
                            </TableCell>
                            <TableCell>
                              <span className={`history-trump-pill ${getTrumpToneClass(round.trump)}`}>
                                <span className="trump-symbol" aria-hidden="true">
                                  {TRUMP_SYMBOLS[round.trump]}
                                </span>{' '}
                                {round.trump === 'No Trump' ? 'None' : round.trump}
                              </span>
                            </TableCell>
                            <TableCell>
                              <span className={`history-bid-pill ${getBidBalanceClass(bidBalance.status)}`}>
                                {roundBidSum}/{round.roundNumber} ({bidBalance.shortDelta})
                              </span>
                            </TableCell>
                            {gameState.players.map((player, playerIndex) => {
                              const bid = round.bids[playerIndex] ?? 0
                              const tricks = round.tricks[playerIndex] ?? 0
                              const score = round.scores[playerIndex] ?? 0

                              return (
                                <TableCell key={`${round.roundNumber}-${player.id}`} align="right">
                                  <span className="history-score-value">
                                    {score >= 0 ? `+${score}` : score}
                                  </span>
                                  <span className="history-bid-tricks">
                                    {bid}/{tricks}
                                  </span>
                                </TableCell>
                              )
                            })}
                            <TableCell align="right">
                              <Button
                                className="history-edit-button"
                                size="small"
                                variant="outlined"
                                onClick={() => onEditRound(round)}
                                aria-label={`Edit Round ${round.roundNumber}`}
                              >
                                Edit
                              </Button>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <Typography className="empty-state" component="p">
                  Saved rounds, trump suits, and bid over/under will appear here after Round 1.
                </Typography>
              )}
            </Box>
          </>
        ) : (
          <Typography className="empty-state" component="p">
            No scores yet. Start the game to build the table.
          </Typography>
        )}
      </CardContent>
    </Card>
  )
}
