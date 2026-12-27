import { Box, Button, Card, CardContent, Chip, Stack, Typography } from '@mui/material'
import { getPostGameStats } from '../state/game'
import type { GameState } from '../types/game'

type PostGameStatsCardProps = {
  gameState: GameState
  onRematch: () => void
  onUndoLastRound: () => void
  onResetGame: () => void
}

const getPodiumTierClass = (rank: number): string => {
  if (rank === 1) {
    return 'podium-tier-gold'
  }

  if (rank === 2) {
    return 'podium-tier-silver'
  }

  if (rank === 3) {
    return 'podium-tier-bronze'
  }

  return 'podium-tier-other'
}

export function PostGameStatsCard({
  gameState,
  onRematch,
  onUndoLastRound,
  onResetGame,
}: PostGameStatsCardProps) {
  const { standings, awards, totalRoundsPlayed } = getPostGameStats(gameState)
  const winners = standings.filter((entry) => entry.rank === 1)
  const podiumEntries = standings.slice(0, 3)
  const remainingEntries = standings.slice(3)
  const lastRound = gameState.rounds.length > 0 ? gameState.rounds[gameState.rounds.length - 1] : null

  const headline =
    winners.length === 1
      ? `${winners[0].name} wins the table!`
      : winners.length > 1
        ? `Tie game: ${winners.map((winner) => winner.name).join(' & ')}!`
        : 'Game complete'

  return (
    <Card className="retro-card post-game-card">
      <CardContent>
        <Box className="card-header-row">
          <div>
            <Typography className="section-label" variant="overline" component="p">
              Post-game summary
            </Typography>
            <Typography className="card-title" component="h2">
              {headline}
            </Typography>
          </div>
          <Chip className="status-chip" label={`${totalRoundsPlayed} rounds`} />
        </Box>

        <Typography className="card-copy" component="p">
          Final podium and table awards across all {totalRoundsPlayed} rounds. Need to fix a typo? You can still edit any round in Round History or undo the final round.
        </Typography>

        <Box className="post-game-body-grid">
          <Box className="podium-section">
            <Typography className="history-heading" component="h3">
              Final podium
            </Typography>
            <div className="podium-grid" aria-label="Final podium">
              {podiumEntries.map((entry) => (
                <Box
                  key={entry.id}
                  className={`podium-card ${getPodiumTierClass(entry.rank)}`}
                >
                  <span className="podium-rank">{entry.rankLabel}</span>
                  <Typography className="podium-name" component="p">
                    {entry.name}
                  </Typography>
                  <Typography className="podium-score" component="p">
                    {entry.totalScore} pts
                  </Typography>
                </Box>
              ))}
            </div>

            {remainingEntries.length > 0 ? (
              <ol className="standings-list post-game-rest-list" aria-label="Additional placements">
                {remainingEntries.map((entry) => (
                  <li key={entry.id} className="standings-item">
                    <span className="standings-rank">{entry.rankLabel}</span>
                    <span className="standings-name">{entry.name}</span>
                    <span className="standings-score-group">
                      <span className="standings-score">{entry.totalScore} pts</span>
                      {entry.pointsBehindLeader > 0 ? (
                        <span className="standings-gap">-{entry.pointsBehindLeader}</span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ol>
            ) : null}
          </Box>

          {awards.length > 0 ? (
            <Box className="awards-section">
              <Typography className="history-heading" component="h3">
                Table awards
              </Typography>
              <div className="awards-grid" aria-label="Post-game awards">
                {awards.map((award) => (
                  <Box key={award.id} className="award-card">
                    <Typography className="award-title" component="p">
                      {award.title}
                    </Typography>
                    <Typography className="award-winner" component="p">
                      {award.winnerText}
                    </Typography>
                    <Typography className="award-detail" component="p">
                      {award.detail}
                    </Typography>
                  </Box>
                ))}
              </div>
            </Box>
          ) : null}
        </Box>

        <Stack spacing={1.25} className="action-stack">
          <Stack direction="row" spacing={1.5} className="action-row">
            <Button className="primary-button" variant="contained" fullWidth onClick={onRematch}>
              Play again
            </Button>
            <Button className="secondary-button" variant="outlined" fullWidth onClick={onResetGame}>
              New setup
            </Button>
          </Stack>
          {lastRound ? (
            <Button
              className="secondary-button undo-round-button"
              variant="outlined"
              fullWidth
              onClick={onUndoLastRound}
            >
              Undo Round {lastRound.roundNumber}
            </Button>
          ) : null}
        </Stack>
      </CardContent>
    </Card>
  )
}
