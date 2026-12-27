import { Box, Button, CssBaseline, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { useState } from 'react'
import { useAtom } from 'jotai'
import { EditRoundDialog } from './components/EditRoundDialog'
import { GameSetupCard } from './components/GameSetupCard'
import { PostGameStatsCard } from './components/PostGameStatsCard'
import { RoundHistoryCard } from './components/RoundHistoryCard'
import { UnifiedScorepadCard } from './components/UnifiedScorepadCard'
import {
  autoPlayRound,
  calculateRoundScore,
  formatTrumpSuit,
  gameStateAtom,
  getPlayerStandings,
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
  const [isUndoDialogOpen, setIsUndoDialogOpen] = useState(false)
  const [showRoundValidation, setShowRoundValidation] = useState(false)
  const [editingRoundNumber, setEditingRoundNumber] = useState<number | null>(null)
  const [isMobileHistoryOpen, setIsMobileHistoryOpen] = useState(false)

  const roundDraftSummary = getRoundDraftSummary(gameState)
  const standings = getPlayerStandings(gameState.players)
  const leaders = standings.filter((entry) => entry.rank === 1)
  const hasRounds = gameState.rounds.length > 0
  const lastSavedRound = hasRounds ? gameState.rounds[gameState.rounds.length - 1] : null
  const hasUnsavedDraftEntries =
    gameState.status === 'active'
    && (gameState.draft.bids.some((value) => value !== null) || gameState.draft.tricks.some((value) => value !== null))

  const leaderBadgeText = !hasRounds
    ? 'Tied at 0'
    : leaders.length === 1
      ? `Lead: ${leaders[0].name} (${leaders[0].totalScore})`
      : `Tied: ${leaders.map((leader) => leader.name).join(' & ')} (${leaders[0].totalScore})`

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
    setIsMobileHistoryOpen(false)
    setGameState((state) => startGame(state))
  }

  const handleRematch = () => {
    setShowRoundValidation(false)
    setEditingRoundNumber(null)
    setIsMobileHistoryOpen(false)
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
    setIsMobileHistoryOpen(false)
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
    if (!lastSavedRound) {
      return
    }

    setIsUndoDialogOpen(true)
  }

  const handleCancelUndo = () => {
    setIsUndoDialogOpen(false)
  }

  const handleConfirmUndo = () => {
    setShowRoundValidation(false)
    setEditingRoundNumber(null)
    setIsMobileHistoryOpen(false)
    setIsUndoDialogOpen(false)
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

  const handleDevAutoPlayRound = () => {
    setShowRoundValidation(false)
    setGameState((state) => autoPlayRound(state))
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

  const isSetup = gameState.status === 'setup'

  return (
    <>
      <CssBaseline />
      <Box className={`app-shell ${isSetup ? '' : 'app-shell-compact'}`}>
        <Box className={`app-frame ${isSetup ? '' : 'app-frame-compact'}`}>
          {isSetup ? (
            <header className="hero-panel">
              <Box className="hero-setup-row">
                <img
                  className="setup-logo-art pixel-art"
                  src={wbig}
                  alt="Wizard joker W logo artwork"
                />
                <Box className="hero-copy">
                  <Typography className="eyebrow" variant="overline" component="p">
                    Wizard scorekeeper
                  </Typography>
                  <Typography className="title" component="h1">
                    Track the trump, bids, and totals.
                  </Typography>
                </Box>
                <img
                  className="setup-joker-art pixel-art"
                  src={jokerBig}
                  alt="Wizard joker card artwork"
                />
              </Box>

              <Stack direction="row" spacing={1.5} className="hero-actions">
                <Button className="primary-button" variant="contained" onClick={handleResetGame}>
                  Reset game
                </Button>
              </Stack>
            </header>
          ) : (
            <header className="compact-top-bar">
              <Box className="compact-brand-group">
                <Typography className="compact-brand" component="h1">
                  WIZARD
                </Typography>
                <span className="compact-round-pill">
                  {gameState.status === 'complete'
                    ? 'Finished'
                    : `Rd ${gameState.currentRound}/${gameState.roundCount}`}
                </span>
                <span className="compact-leader-pill">{leaderBadgeText}</span>
              </Box>

              <Box className="compact-bar-actions">
                {import.meta.env.DEV && gameState.status === 'active' ? (
                  <Button
                    className="secondary-button compact-bar-button dev-action-button"
                    variant="outlined"
                    onClick={handleDevAutoPlayRound}
                    title="Local dev only: auto-fill valid random bids & tricks and advance to the next round"
                  >
                    Dev: Next Rd
                  </Button>
                ) : null}
                <Button
                  className="secondary-button compact-bar-button history-toggle-btn"
                  variant="outlined"
                  onClick={() => setIsMobileHistoryOpen((prev) => !prev)}
                >
                  {isMobileHistoryOpen
                    ? gameState.status === 'complete'
                      ? 'Summary'
                      : `Rd ${gameState.currentRound}`
                    : `History (${gameState.rounds.length})`}
                </Button>
                <Button
                  className="secondary-button compact-bar-button"
                  variant="outlined"
                  onClick={handleResetGame}
                >
                  Reset
                </Button>
              </Box>
            </header>
          )}

          <main className="content-grid">
            {isSetup ? (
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
              <Box className={`scorepad-workspace ${isMobileHistoryOpen ? 'show-mobile-history' : ''}`}>
                <Box className="workspace-primary">
                  {gameState.status === 'complete' ? (
                    <PostGameStatsCard
                      gameState={gameState}
                      onRematch={handleRematch}
                      onUndoLastRound={handleUndoLastRound}
                      onResetGame={handleResetGame}
                    />
                  ) : (
                    <UnifiedScorepadCard
                      gameState={gameState}
                      showValidationErrors={showRoundValidation}
                      onTrumpChange={handleTrumpChange}
                      onBidChange={handleBidChange}
                      onTrickChange={handleTrickChange}
                      onSaveRound={handleSaveRound}
                      onUndoLastRound={handleUndoLastRound}
                    />
                  )}
                </Box>

                <Box className="workspace-history">
                  <RoundHistoryCard
                    gameState={gameState}
                    onEditRound={handleStartEditRound}
                    onCloseMobile={isMobileHistoryOpen ? () => setIsMobileHistoryOpen(false) : undefined}
                  />
                </Box>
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

        <Dialog
          open={isUndoDialogOpen && lastSavedRound !== null}
          onClose={handleCancelUndo}
          aria-labelledby="undo-round-title"
          aria-describedby="undo-round-description"
          slotProps={{ paper: { className: 'retro-dialog-paper' } }}
        >
          <DialogTitle id="undo-round-title">
            {lastSavedRound ? `Undo Round ${lastSavedRound.roundNumber}?` : 'Undo last round?'}
          </DialogTitle>
          <DialogContent>
            <DialogContentText id="undo-round-description">
              {lastSavedRound
                ? `This will roll back Round ${lastSavedRound.roundNumber} and load its trump, bids, and tricks back into the scorepad for editing.`
                : 'This will roll back the last saved round for editing.'}
              {hasUnsavedDraftEntries
                ? ` Any unsaved entries currently typed for Round ${gameState.currentRound} will be cleared.`
                : ''}
            </DialogContentText>
          </DialogContent>
          <DialogActions>
            <Button className="secondary-button" onClick={handleCancelUndo}>
              Cancel
            </Button>
            <Button className="primary-button" onClick={handleConfirmUndo} autoFocus>
              {lastSavedRound ? `Undo Round ${lastSavedRound.roundNumber}` : 'Undo round'}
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
