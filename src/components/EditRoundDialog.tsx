import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useRef, useState } from 'react'
import { formatTrumpSuit, TRUMP_OPTIONS, validateRoundDraft } from '../state/game'
import type { PlayerScore, RoundDraft, RoundDraftValue, RoundRecord, TrumpSuit } from '../types/game'
import { NumericRoundField } from './NumericRoundField'

type EditRoundDialogProps = {
  round: RoundRecord
  players: PlayerScore[]
  onClose: () => void
  onSave: (roundNumber: number, draft: RoundDraft) => void
}

export function EditRoundDialog({ round, players, onClose, onSave }: EditRoundDialogProps) {
  const [draft, setDraft] = useState<RoundDraft>(() => ({
    trump: round.trump,
    bids: players.map((_, index) => round.bids[index] ?? 0),
    tricks: players.map((_, index) => round.tricks[index] ?? 0),
  }))

  const bidInputRefs = useRef<(HTMLInputElement | null)[]>([])
  const trickInputRefs = useRef<(HTMLInputElement | null)[]>([])
  const saveButtonRef = useRef<HTMLButtonElement | null>(null)

  const playerNames = players.map((player) => player.name)
  const summary = validateRoundDraft(draft, players.length, round.roundNumber, playerNames, true)

  const focusNextField = (column: 'bids' | 'tricks', currentIndex: number) => {
    const refs = column === 'bids' ? bidInputRefs.current : trickInputRefs.current
    const nextInput = refs[currentIndex + 1]

    if (nextInput && !nextInput.disabled) {
      nextInput.focus()
      return
    }

    if (column === 'tricks' && saveButtonRef.current && !saveButtonRef.current.disabled) {
      saveButtonRef.current.focus()
      return
    }

    refs[currentIndex]?.blur()
  }

  const updateField = (field: 'bids' | 'tricks', playerIndex: number, value: RoundDraftValue) => {
    setDraft((prev) => {
      const nextValues = [...prev[field]]
      nextValues[playerIndex] = value
      return { ...prev, [field]: nextValues }
    })
  }

  const handleSave = () => {
    if (!summary.canSubmitRound) {
      return
    }

    onSave(round.roundNumber, draft)
  }

  const tricksStatusVariant = summary.isTricksTotalValid
    ? 'valid'
    : summary.tricksDelta > 0
      ? 'error'
      : 'warning'

  return (
    <Dialog
      open
      onClose={onClose}
      aria-labelledby="edit-round-title"
      aria-describedby="edit-round-description"
      maxWidth="sm"
      fullWidth
      slotProps={{ paper: { className: 'retro-dialog-paper' } }}
    >
      <DialogTitle id="edit-round-title">Edit Round {round.roundNumber}</DialogTitle>
      <DialogContent>
        <DialogContentText id="edit-round-description">
          Fix any bids, tricks, or trump suit for Round {round.roundNumber}. Later rounds stay intact and running totals recalculate automatically.
        </DialogContentText>

        <Stack spacing={1.75} className="edit-round-form">
          <TextField
            className="trump-select"
            select
            label="Trump"
            value={draft.trump}
            onChange={(event) => setDraft((prev) => ({ ...prev, trump: event.target.value as TrumpSuit }))}
            fullWidth
          >
            {TRUMP_OPTIONS.map((trump) => (
              <MenuItem key={trump} value={trump}>
                {formatTrumpSuit(trump)}
              </MenuItem>
            ))}
          </TextField>

          <Box className={`round-tally-bar round-tally-${tricksStatusVariant}`} role="status" aria-live="polite">
            <Typography className="round-tally-text" component="p">
              Bids: {summary.totalBids} / {summary.expectedTricks}
              {summary.missingBidIndices.length > 0 ? ` (${summary.missingBidIndices.length} missing)` : ''}
            </Typography>
            <Typography className="round-tally-text" component="p">
              {summary.isTricksTotalValid
                ? `Tricks: ${summary.totalTricks} / ${summary.expectedTricks} (exact match)`
                : summary.tricksDelta > 0
                  ? `Tricks: ${summary.totalTricks} / ${summary.expectedTricks} (${summary.tricksDelta} too many)`
                  : `Tricks: ${summary.totalTricks} / ${summary.expectedTricks} (${summary.expectedTricks - summary.totalTricks} remaining)`}
            </Typography>
          </Box>

          <Stack spacing={1.25}>
            {players.map((player, index) => {
              const isLastPlayer = index === players.length - 1

              return (
                <Stack key={player.id} className="round-row" spacing={1}>
                  <Typography className="round-player-name" component="p">
                    {player.name}
                  </Typography>
                  <Stack direction="row" spacing={1.25} className="round-input-grid">
                    <NumericRoundField
                      label="Bid"
                      playerName={player.name}
                      value={draft.bids[index] ?? null}
                      maxValue={round.roundNumber}
                      onChange={(nextValue) => updateField('bids', index, nextValue)}
                      onAdvance={() => focusNextField('bids', index)}
                      inputRef={(element) => {
                        bidInputRefs.current[index] = element
                      }}
                      enterKeyHint={isLastPlayer ? 'done' : 'next'}
                      showRequiredError
                      disabled={false}
                    />
                    <NumericRoundField
                      label="Tricks"
                      playerName={player.name}
                      value={draft.tricks[index] ?? null}
                      maxValue={round.roundNumber}
                      onChange={(nextValue) => updateField('tricks', index, nextValue)}
                      onAdvance={() => focusNextField('tricks', index)}
                      inputRef={(element) => {
                        trickInputRefs.current[index] = element
                      }}
                      enterKeyHint={isLastPlayer ? 'done' : 'next'}
                      showRequiredError
                      disabled={false}
                    />
                  </Stack>
                </Stack>
              )
            })}
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button className="secondary-button" onClick={onClose}>
          Cancel
        </Button>
        <Button
          ref={saveButtonRef}
          className="primary-button"
          onClick={handleSave}
          disabled={!summary.canSubmitRound}
        >
          Save changes
        </Button>
      </DialogActions>
    </Dialog>
  )
}
