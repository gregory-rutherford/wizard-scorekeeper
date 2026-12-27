import { Box, Card, CardContent, Chip, Typography } from '@mui/material'
import { getPlayerStandings } from '../state/game'
import type { GameState } from '../types/game'

type StandingsCardProps = {
  gameState: GameState
}

export function StandingsCard({ gameState }: StandingsCardProps) {
  const standings = getPlayerStandings(gameState.players)

  if (standings.length === 0) {
    return null
  }

  const leaders = standings.filter((entry) => entry.rank === 1)
  const hasRounds = gameState.rounds.length > 0
  const leaderChipLabel = !hasRounds
    ? 'All tied at 0'
    : leaders.length === 1
      ? `Leader: ${leaders[0].name}`
      : `Tied: ${leaders.map((leader) => leader.name).join(' & ')}`

  return (
    <Card className="retro-card standings-card">
      <CardContent>
        <Box className="card-header-row">
          <div>
            <Typography className="section-label" variant="overline" component="p">
              Standings
            </Typography>
            <Typography className="card-title" component="h2">
              {gameState.status === 'complete' ? 'Final placements' : 'Who is in the lead'}
            </Typography>
          </div>
          <Chip className="leader-chip" label={leaderChipLabel} />
        </Box>

        <ol className="standings-list" aria-label="Player standings">
          {standings.map((entry) => {
            const isLeader = hasRounds && entry.rank === 1

            return (
              <li
                key={entry.id}
                className={`standings-item ${isLeader ? 'standings-item-leader' : ''}`}
              >
                <span className={`standings-rank ${isLeader ? 'standings-rank-first' : ''}`}>
                  {entry.rankLabel}
                </span>
                <span className="standings-name">{entry.name}</span>
                <span className="standings-score-group">
                  <span className="standings-score">{entry.totalScore} pts</span>
                  {hasRounds && entry.pointsBehindLeader > 0 ? (
                    <span className="standings-gap">-{entry.pointsBehindLeader}</span>
                  ) : isLeader ? (
                    <span className="standings-lead-tag">Lead</span>
                  ) : null}
                </span>
              </li>
            )
          })}
        </ol>
      </CardContent>
    </Card>
  )
}
