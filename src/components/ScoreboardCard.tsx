import { Box, Card, CardContent, Chip, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { formatTrumpSuit, TRUMP_SYMBOLS } from '../state/game'
import type { GameState, TrumpSuit } from '../types/game'

type ScoreboardCardProps = {
  gameState: GameState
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

export function ScoreboardCard({ gameState }: ScoreboardCardProps) {
  const isActive = gameState.status === 'active'
  const lastRound = gameState.rounds.length > 0 ? gameState.rounds[gameState.rounds.length - 1] : null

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
                        {gameState.players.map((player) => (
                          <TableCell key={player.id} align="right">
                            {player.name}
                          </TableCell>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {gameState.rounds.map((round) => (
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
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <Typography className="empty-state" component="p">
                  Saved rounds and their trump suits will appear here after Round 1.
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
