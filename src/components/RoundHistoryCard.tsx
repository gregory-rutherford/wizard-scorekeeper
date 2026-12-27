import { Box, Button, Card, CardContent, Chip, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { getBidBalance, TRUMP_SYMBOLS } from '../state/game'
import type { GameState, RoundRecord, TrumpSuit } from '../types/game'

type RoundHistoryCardProps = {
  gameState: GameState
  onEditRound: (round: RoundRecord) => void
  onCloseMobile?: () => void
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

export function RoundHistoryCard({ gameState, onEditRound, onCloseMobile }: RoundHistoryCardProps) {
  return (
    <Card className="retro-card history-panel-card">
      <CardContent>
        <Box className="card-header-row">
          <div>
            <Typography className="section-label" variant="overline" component="p">
              History
            </Typography>
            <Typography className="card-title" component="h2">
              Past rounds
            </Typography>
          </div>
          <Box className="history-header-actions">
            <Chip
              className="status-chip"
              label={`${gameState.rounds.length} ${gameState.rounds.length === 1 ? 'round' : 'rounds'}`}
            />
            {onCloseMobile ? (
              <Button className="secondary-button compact-bar-button" size="small" onClick={onCloseMobile}>
                Back
              </Button>
            ) : null}
          </Box>
        </Box>

        {gameState.rounds.length > 0 ? (
          <div className="scoreboard-table-wrap round-history-table-wrap">
            <Table className="scoreboard-table round-history-table" size="small" aria-label="Round history">
              <TableHead>
                <TableRow>
                  <TableCell className="history-sticky-col">Rd</TableCell>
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
                      <TableCell component="th" scope="row" className="history-sticky-col">
                        {round.roundNumber}
                      </TableCell>
                      <TableCell>
                        <span
                          className={`history-trump-pill ${getTrumpToneClass(round.trump)}`}
                          title={round.trump}
                          aria-label={round.trump}
                        >
                          <span className="trump-symbol" aria-hidden="true">
                            {TRUMP_SYMBOLS[round.trump]}
                          </span>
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
      </CardContent>
    </Card>
  )
}
