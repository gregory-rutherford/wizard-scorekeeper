import { Box, Button, CssBaseline, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { useState } from 'react'
import { useAtom } from 'jotai'
import { EditRoundDialog } from './components/EditRoundDialog'
import { GameSetupCard } from './components/GameSetupCard'
import { PostGameStatsCard } from './components/PostGameStatsCard'
import { RoundEntryCard } from './components/RoundEntryCard'
import { ScoreboardCard } from './components/ScoreboardCard'
import { StandingsCard } from './components/StandingsCard'
import {
  calculateRoundScore,
  formatTrumpSuit,
  gameStateAtom,
  getRoundDraftSummary,
  normalizeGameState,
  rematchGame,
  resetGame,
  setDraftTrump,
  setDraftValue,
  setPlayerName,
  setPlayerCount,
  setRoundCount,
  startGame,
  submitRound,
  undoLastRound,
  updatePastRound,
} from './state/game'
import type { RoundDraft, RoundDraftValue, RoundRecord } from './types/game'
import jokerBig from './assets/jokerbig.png'
import wbig from './assets/wbig.png'
import './App.css'

function App() {
  const [storedGameState, setGameState] = useAtom(gameStateAtom)
  const gameState = normalizeGameState(storedGameState)
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false)
  const [isSaveDialogOpen, setIsSaveDialogOpen] = useState(false)
  const [showRoundValidation, setShowRoundValidation] = useState(false)
  const [editingRoundNumber, setEditingRoundNumber] = useState<number | null>(null)

  const roundDraftSummary = getRoundDraftSummary(gameState)
  const editingRound: RoundRecord | null =
    editingRoundNumber !== null
      ? (gameState.rounds.find((round) => round.roundNumber === editingRoundNumber) ?? null)
      : null

  const handlePlayerCountChange = (value: number) => {
    setGameState((state) => setPlayerCount(state, value))
  }

  const handleRoundCountChange = (value: number) => {
    setGameState((state) => setRoundCount(state, value))
  }

  const handlePlayerNameChange = (playerIndex: number, value: string) => {
    setGameState((state) => setPlayerName(state, playerIndex, value))
  }

  const handleStartGame = () => {
    setShowRoundValidation(false)
    setEditingRoundNumber(null)
    setGameState((state) => startGame(state))
  }

  const handleRematch = () => {
    setShowRoundValidation(false)
    setEditingRoundNumber(null)
    setGameState((state) => rematchGame(state))
  }

  const handleResetGame = () => {
    setIsResetDialogOpen(true)
  }

  const handleCancelReset = () => {
    setIsResetDialogOpen(false)
  }

  const handleConfirmReset = () => {
    setGameState(resetGame())
    setShowRoundValidation(false)
    setEditingRoundNumber(null)
    setIsResetDialogOpen(false)
  }

  const handleTrumpChange = (trump: typeof gameState.draft.trump) => {
    setGameState((state) => setDraftTrump(state, trump))
  }

  const handleBidChange = (playerIndex: number, value: RoundDraftValue) => {
    setGameState((state) => setDraftValue(state, 'bids', playerIndex, value))
  }

  const handleTrickChange = (playerIndex: number, value: RoundDraftValue) => {
    setGameState((state) => setDraftValue(state, 'tricks', playerIndex, value))
  }

  const handleSaveRound = () => {
    if (!roundDraftSummary.canSubmitRound) {
      setShowRoundValidation(true)
    }

    setIsSaveDialogOpen(true)
  }

  const handleCancelSave = () => {
    setIsSaveDialogOpen(false)
  }

  const handleConfirmSave = () => {
    if (!roundDraftSummary.canSubmitRound) {
      return
    }

    setGameState((state) => submitRound(state))
    setShowRoundValidation(false)
    setIsSaveDialogOpen(false)
  }

  const handleUndoLastRound = () => {
    setShowRoundValidation(false)
    setEditingRoundNumber(null)
    setGameState((state) => undoLastRound(state))
  }

  const handleStartEditRound = (round: RoundRecord) => {
    setEditingRoundNumber(round.roundNumber)
  }

  const handleCloseEditRound = () => {
    setEditingRoundNumber(null)
  }

  const handleSaveEditedRound = (roundNumber: number, draft: RoundDraft) => {
    setGameState((state) => updatePastRound(state, roundNumber, draft))
    setEditingRoundNumber(null)
  }

  const roundPreviewRows = gameState.status === 'active'
    ? gameState.players.map((player, index) => {
        const bid = gameState.draft.bids[index] ?? null
        const tricks = gameState.draft.tricks[index] ?? null
        const hasBothValues = bid !== null && tricks !== null
        const roundScore = hasBothValues ? calculateRoundScore(bid, tricks) : null

        return {
          id: player.id,
          name: player.name,
          bid,
          tricks,
          roundScore,
          nextTotal: roundScore !== null ? player.totalScore + roundScore : null,
        }
      })
    : []

  const validationIssues: string[] = []

  if (roundDraftSummary.missingBidNames.length > 0) {
    validationIssues.push(`Missing bid entry for: ${roundDraftSummary.missingBidNames.join(', ')}.`)
  }

  if (roundDraftSummary.missingTrickNames.length > 0) {
    validationIssues.push(`Missing tricks entry for: ${roundDraftSummary.missingTrickNames.join(', ')}.`)
  }

  if (roundDraftSummary.tricksDelta < 0) {
    const missingTricks = Math.abs(roundDraftSummary.tricksDelta)
    validationIssues.push(
      `Tricks total ${roundDraftSummary.totalTricks} of ${roundDraftSummary.expectedTricks} — ${missingTricks} ${missingTricks === 1 ? 'trick' : 'tricks'} short for Round ${gameState.currentRound}.`,
    )
  } else if (roundDraftSummary.tricksDelta > 0) {
    const extraTricks = roundDraftSummary.tricksDelta
    validationIssues.push(
      `Tricks total ${roundDraftSummary.totalTricks} of ${roundDraftSummary.expectedTricks} — ${extraTricks} ${extraTricks === 1 ? 'trick' : 'tricks'} too many for Round ${gameState.currentRound}.`,
    )
  }

  return (
    <>
      <CssBaseline />
      <Box className="app-shell">
        <Box className="app-frame">
          <header className="hero-panel">
            <Box className={gameState.status === 'setup' ? 'hero-setup-row' : 'hero-standard-row'}>
              {gameState.status === 'setup' ? (
                <img
                  className="setup-logo-art pixel-art"
                  src={wbig}
                  alt="Wizard joker W logo artwork"
                />
              ) : null}
              <Box className="hero-copy">
                <Typography className="eyebrow" variant="overline" component="p">
                  Wizard scorekeeper
                </Typography>
                <Typography className="title" component="h1">
                  Track the trump, bids, and totals.
                </Typography>
              </Box>

              {gameState.status === 'setup' ? (
                <img
                  className="setup-joker-art pixel-art"
                  src={jokerBig}
                  alt="Wizard joker card artwork"
                />
              ) : null}
            </Box>

            <Stack direction="row" spacing={1.5} className="hero-actions">
              <Button className="primary-button" variant="contained" onClick={handleResetGame}>
                Reset game
              </Button>
            </Stack>
          </header>

          <main className="content-grid">
            {gameState.status === 'setup' ? (
              <GameSetupCard
                status={gameState.status}
                playerCount={gameState.playerCount}
                roundCount={gameState.roundCount}
                playerNames={gameState.playerNames}
                onPlayerCountChange={handlePlayerCountChange}
                onRoundCountChange={handleRoundCountChange}
                onPlayerNameChange={handlePlayerNameChange}
                onStartGame={handleStartGame}
                onResetGame={handleResetGame}
              />
            ) : (
              <Box className="active-game-grid">
                <Box className="scoreboard-column">
                  {gameState.status === 'active' ? <StandingsCard gameState={gameState} /> : null}
                  <ScoreboardCard gameState={gameState} onEditRound={handleStartEditRound} />
                </Box>
                {gameState.status === 'complete' ? (
                  <PostGameStatsCard
                    gameState={gameState}
                    onRematch={handleRematch}
                    onUndoLastRound={handleUndoLastRound}
                    onResetGame={handleResetGame}
                  />
                ) : (
                  <RoundEntryCard
                    gameState={gameState}
                    showValidationErrors={showRoundValidation}
                    onTrumpChange={handleTrumpChange}
                    onBidChange={handleBidChange}
                    onTrickChange={handleTrickChange}
                    onSaveRound={handleSaveRound}
                    onUndoLastRound={handleUndoLastRound}
                    onResetGame={handleResetGame}
                  />
                )}
              </Box>
            )}
          </main>

          <footer className="footer-note">
            <Typography component="p">Built for Steve McKean and Co. But all are welcome to use :)</Typography>
          </footer>
        </Box>

        <Dialog
          open={isResetDialogOpen}
          onClose={handleCancelReset}
          aria-labelledby="reset-game-title"
          aria-describedby="reset-game-description"
          slotProps={{ paper: { className: 'retro-dialog-paper' } }}
        >
          <DialogTitle id="reset-game-title">Reset the game?</DialogTitle>
          <DialogContent>
            <DialogContentText id="reset-game-description">
              This will clear the current game, round history, scores, and any in-progress setup changes.
            </DialogContentText>
          </DialogContent>
          <DialogActions>
            <Button className="secondary-button" onClick={handleCancelReset}>
              Cancel
            </Button>
            <Button className="primary-button" onClick={handleConfirmReset} autoFocus>
              Reset game
            </Button>
          </DialogActions>
        </Dialog>

        <Dialog
          open={isSaveDialogOpen}
          onClose={handleCancelSave}
          aria-labelledby="save-round-title"
          aria-describedby="save-round-description"
          maxWidth="md"
          fullWidth
          slotProps={{ paper: { className: 'retro-dialog-paper' } }}
        >
          <DialogTitle id="save-round-title">Save this round?</DialogTitle>
          <DialogContent>
            <DialogContentText id="save-round-description">
              {roundDraftSummary.canSubmitRound
                ? 'Review the verified trick total and projected score changes before locking in the round.'
                : 'Fix the issues below before saving this round.'}
            </DialogContentText>

            <Box className="preview-summary">
              <Typography className="preview-meta" component="p">
                Round {gameState.currentRound} of {gameState.roundCount} | Trump: {formatTrumpSuit(gameState.draft.trump)}
              </Typography>

              {roundDraftSummary.canSubmitRound ? (
                <Box className="validation-banner validation-banner-valid" role="status">
                  <Typography className="validation-banner-title" component="p">
                    Tricks total verified ({roundDraftSummary.totalTricks} / {roundDraftSummary.expectedTricks})
                  </Typography>
                  <Typography className="validation-banner-copy" component="p">
                    All player bids and tricks are filled in and match Round {gameState.currentRound}.
                  </Typography>
                </Box>
              ) : (
                <Box className="validation-banner validation-banner-error" role="alert">
                  <Typography className="validation-banner-title" component="p">
                    Cannot save round yet
                  </Typography>
                  <ul className="validation-issue-list">
                    {validationIssues.map((issue) => (
                      <li key={issue}>{issue}</li>
                    ))}
                  </ul>
                </Box>
              )}

              <Box className="scoreboard-table-wrap preview-table-wrap">
                <Table className="scoreboard-table preview-table" size="small" aria-label="Round score preview">
                  <TableHead>
                    <TableRow>
                      <TableCell>Player</TableCell>
                      <TableCell align="right">Bid</TableCell>
                      <TableCell align="right">Tricks</TableCell>
                      <TableCell align="right">Round</TableCell>
                      <TableCell align="right">After</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {roundPreviewRows.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell component="th" scope="row">
                          {row.name}
                        </TableCell>
                        <TableCell align="right" className={row.bid === null ? 'missing-cell' : undefined}>
                          {row.bid === null ? 'Missing' : row.bid}
                        </TableCell>
                        <TableCell align="right" className={row.tricks === null ? 'missing-cell' : undefined}>
                          {row.tricks === null ? 'Missing' : row.tricks}
                        </TableCell>
                        <TableCell align="right">
                          {row.roundScore === null ? '—' : row.roundScore >= 0 ? `+${row.roundScore}` : row.roundScore}
                        </TableCell>
                        <TableCell align="right">{row.nextTotal === null ? '—' : row.nextTotal}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow className="preview-total-row">
                      <TableCell component="th" scope="row">
                        Total
                      </TableCell>
                      <TableCell align="right">{roundDraftSummary.totalBids}</TableCell>
                      <TableCell
                        align="right"
                        className={roundDraftSummary.isTricksTotalValid ? 'total-valid-cell' : 'total-error-cell'}
                      >
                        {roundDraftSummary.totalTricks} / {roundDraftSummary.expectedTricks}
                      </TableCell>
                      <TableCell align="right">—</TableCell>
                      <TableCell align="right">—</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </Box>
            </Box>
          </DialogContent>
          <DialogActions>
            <Button
              className="secondary-button"
              onClick={handleCancelSave}
              autoFocus={!roundDraftSummary.canSubmitRound}
            >
              {roundDraftSummary.canSubmitRound ? 'Cancel' : 'Go back & fix'}
            </Button>
            <Button
              className="primary-button"
              onClick={handleConfirmSave}
              disabled={!roundDraftSummary.canSubmitRound}
              autoFocus={roundDraftSummary.canSubmitRound}
            >
              Save round
            </Button>
          </DialogActions>
        </Dialog>

        {editingRound ? (
          <EditRoundDialog
            key={`edit-round-${editingRound.roundNumber}`}
            round={editingRound}
            players={gameState.players}
            onClose={handleCloseEditRound}
            onSave={handleSaveEditedRound}
          />
        ) : null}
      </Box>
    </>
  )
}

export default App
