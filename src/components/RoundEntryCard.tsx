import { Box, Button, Card, CardContent, Chip, MenuItem, Stack, TextField, Typography } from '@mui/material'
import { useRef, useState } from 'react'
import { formatTrumpSuit, getRoundDraftSummary, shouldAutoAdvanceRoundInput, TRUMP_OPTIONS } from '../state/game'
import type { GameState, RoundDraftValue, TrumpSuit } from '../types/game'

type RoundEntryCardProps = {
  gameState: GameState
  showValidationErrors: boolean
  onTrumpChange: (trump: TrumpSuit) => void
  onBidChange: (playerIndex: number, value: RoundDraftValue) => void
  onTrickChange: (playerIndex: number, value: RoundDraftValue) => void
  onSaveRound: () => void
  onResetGame: () => void
}

type NumericRoundFieldProps = {
  label: string
  playerName: string
  value: RoundDraftValue
  maxValue: number
  onChange: (value: RoundDraftValue) => void
  onAdvance: () => void
  inputRef: (element: HTMLInputElement | null) => void
  enterKeyHint: 'next' | 'done'
  showRequiredError: boolean
  disabled: boolean
}

function NumericRoundField({
  label,
  playerName,
  value,
  maxValue,
  onChange,
  onAdvance,
  inputRef,
  enterKeyHint,
  showRequiredError,
  disabled,
}: NumericRoundFieldProps) {
  const [rangeErrorState, setRangeErrorState] = useState<{
    message: string
    value: RoundDraftValue
    maxValue: number
  } | null>(null)
  const selectOnMouseUpRef = useRef(false)

  const displayValue = value === null ? '' : String(value)
  const rangeError =
    rangeErrorState && rangeErrorState.value === value && rangeErrorState.maxValue === maxValue
      ? rangeErrorState.message
      : null

  const handleTextChange = (nextValue: string) => {
    if (nextValue === '') {
      setRangeErrorState(null)
      onChange(null)
      return
    }

    if (!/^\d+$/.test(nextValue)) {
      return
    }

    const parsedValue = Number(nextValue)

    if (parsedValue > maxValue) {
      setRangeErrorState({ message: `Max ${maxValue}`, value, maxValue })
      return
    }

    setRangeErrorState(null)
    onChange(parsedValue)

    if (shouldAutoAdvanceRoundInput(parsedValue, maxValue)) {
      onAdvance()
    }
  }

  const handleFocus = (event: React.FocusEvent<HTMLInputElement>) => {
    selectOnMouseUpRef.current = true
    event.currentTarget.select()
  }

  const handleMouseUp = (event: React.MouseEvent<HTMLInputElement>) => {
    if (selectOnMouseUpRef.current) {
      event.preventDefault()
      selectOnMouseUpRef.current = false
    }
  }

  const handleBlur = () => {
    selectOnMouseUpRef.current = false
    setRangeErrorState(null)
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      onAdvance()
    }
  }

  const isRequiredError = showRequiredError && value === null
  const helperText = rangeError ?? (isRequiredError ? 'Required' : undefined)

  return (
    <TextField
      className="round-field"
      label={label}
      type="text"
      placeholder="—"
      value={displayValue}
      onChange={(event) => handleTextChange(event.target.value)}
      onFocus={handleFocus}
      onMouseUp={handleMouseUp}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      inputRef={inputRef}
      error={Boolean(rangeError) || isRequiredError}
      helperText={helperText}
      slotProps={{
        inputLabel: { shrink: true },
        htmlInput: {
          'aria-label': `${playerName} ${label}`,
          min: 0,
          max: maxValue,
          inputMode: 'numeric',
          pattern: '[0-9]*',
          enterKeyHint,
          autoComplete: 'off',
        },
      }}
      disabled={disabled}
      fullWidth
    />
  )
}

export function RoundEntryCard({
  gameState,
  showValidationErrors,
  onTrumpChange,
  onBidChange,
  onTrickChange,
  onSaveRound,
  onResetGame,
}: RoundEntryCardProps) {
  const isActive = gameState.status === 'active'
  const isComplete = gameState.status === 'complete'
  const maxRoundValue = gameState.currentRound
  const summary = getRoundDraftSummary(gameState)

  const bidInputRefs = useRef<(HTMLInputElement | null)[]>([])
  const trickInputRefs = useRef<(HTMLInputElement | null)[]>([])
  const saveButtonRef = useRef<HTMLButtonElement | null>(null)

  const focusNextField = (column: 'bids' | 'tricks', currentIndex: number) => {
    const nextIndex = currentIndex + 1
    const refs = column === 'bids' ? bidInputRefs.current : trickInputRefs.current
    const nextInput = refs[nextIndex]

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

  const tricksStatusVariant = !isActive
    ? 'neutral'
    : summary.isTricksTotalValid
      ? 'valid'
      : summary.tricksDelta > 0
        ? 'error'
        : 'warning'

  const tricksStatusMessage = (() => {
    if (summary.isTricksTotalValid) {
      return `Tricks: ${summary.totalTricks} / ${summary.expectedTricks} (exact match)`
    }

    if (summary.tricksDelta > 0) {
      const overBy = summary.tricksDelta
      return `Tricks: ${summary.totalTricks} / ${summary.expectedTricks} (${overBy} too many)`
    }

    const remaining = summary.expectedTricks - summary.totalTricks

    if (summary.missingTrickIndices.length > 0 && remaining === 0) {
      return `Tricks: ${summary.totalTricks} / ${summary.expectedTricks} (${summary.missingTrickIndices.length} missing)`
    }

    return `Tricks: ${summary.totalTricks} / ${summary.expectedTricks} (${remaining} remaining)`
  })()

  return (
    <Card className="retro-card round-card">
      <CardContent>
        <Box className="card-header-row">
          <div>
            <Typography className="section-label" variant="overline" component="p">
              Round entry
            </Typography>
            <Typography className="card-title" component="h2">
              Round {gameState.currentRound} of {gameState.roundCount}
            </Typography>
          </div>
          <Chip
            className="status-chip"
            label={isComplete ? 'Finished' : isActive ? 'Recording' : 'Waiting'}
          />
        </Box>

        <Typography className="card-copy" component="p">
          Record bids, tricks, and the trump suit for the current round. Typing a valid number jumps to the next player automatically.
        </Typography>

        <TextField
          className="trump-select"
          select
          label="Trump"
          value={gameState.draft.trump}
          onChange={(event) => onTrumpChange(event.target.value as TrumpSuit)}
          fullWidth
          disabled={!isActive}
        >
          {TRUMP_OPTIONS.map((trump) => (
            <MenuItem key={trump} value={trump}>
              {formatTrumpSuit(trump)}
            </MenuItem>
          ))}
        </TextField>

        {isActive && gameState.players.length > 0 ? (
          <Box className={`round-tally-bar round-tally-${tricksStatusVariant}`} role="status" aria-live="polite">
            <Typography className="round-tally-text" component="p">
              Bids: {summary.totalBids} / {summary.expectedTricks}
              {summary.missingBidIndices.length > 0 ? ` (${summary.missingBidIndices.length} missing)` : ''}
            </Typography>
            <Typography className="round-tally-text" component="p">
              {tricksStatusMessage}
            </Typography>
          </Box>
        ) : null}

        <Stack spacing={1.5}>
          {gameState.players.length > 0 ? (
            gameState.players.map((player, index) => {
              const isLastPlayer = index === gameState.players.length - 1

              return (
                <Stack key={player.id} className="round-row" spacing={1.25}>
                  <Typography className="round-player-name" component="p">
                    {player.name}
                  </Typography>
                  <Stack direction="row" spacing={1.25} className="round-input-grid">
                    <NumericRoundField
                      label="Bid"
                      playerName={player.name}
                      value={gameState.draft.bids[index] ?? null}
                      maxValue={maxRoundValue}
                      onChange={(nextValue) => onBidChange(index, nextValue)}
                      onAdvance={() => focusNextField('bids', index)}
                      inputRef={(element) => {
                        bidInputRefs.current[index] = element
                      }}
                      enterKeyHint={isLastPlayer ? 'done' : 'next'}
                      showRequiredError={showValidationErrors}
                      disabled={!isActive}
                    />
                    <NumericRoundField
                      label="Tricks"
                      playerName={player.name}
                      value={gameState.draft.tricks[index] ?? null}
                      maxValue={maxRoundValue}
                      onChange={(nextValue) => onTrickChange(index, nextValue)}
                      onAdvance={() => focusNextField('tricks', index)}
                      inputRef={(element) => {
                        trickInputRefs.current[index] = element
                      }}
                      enterKeyHint={isLastPlayer ? 'done' : 'next'}
                      showRequiredError={showValidationErrors}
                      disabled={!isActive}
                    />
                  </Stack>
                </Stack>
              )
            })
          ) : (
            <Typography className="empty-state" component="p">
              Start a game to unlock the round entry form.
            </Typography>
          )}
        </Stack>

        <Stack direction="row" spacing={1.5} className="action-row">
          <Button
            ref={saveButtonRef}
            className="primary-button"
            variant="contained"
            fullWidth
            onClick={onSaveRound}
            disabled={!isActive}
          >
            Save round
          </Button>
          <Button className="secondary-button" variant="outlined" fullWidth onClick={onResetGame}>
            Reset
          </Button>
        </Stack>
      </CardContent>
    </Card>
  )
}
