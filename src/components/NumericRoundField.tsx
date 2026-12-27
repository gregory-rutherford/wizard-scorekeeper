import { TextField } from '@mui/material'
import { useRef, useState } from 'react'
import { shouldAutoAdvanceRoundInput } from '../state/game'
import type { RoundDraftValue } from '../types/game'

export type NumericRoundFieldProps = {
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

export function NumericRoundField({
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
