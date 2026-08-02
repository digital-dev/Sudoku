import { useGameStore } from '../state/gameStore';

interface DigitButtonProps {
  digit: number;
}

function DigitButton({ digit }: DigitButtonProps) {
  const enterDigit = useGameStore((s) => s.enterDigit);
  const isComplete = useGameStore((s) => s.completedDigits().has(digit));

  return (
    <button
      type="button"
      data-testid={`numpad-${digit}`}
      className={isComplete ? 'numpad__digit numpad__digit--complete' : 'numpad__digit'}
      onClick={() => enterDigit(digit)}
      disabled={isComplete}
      aria-label={isComplete ? `${digit} complete` : `Enter ${digit}`}
    >
      {isComplete ? '✓' : digit}
    </button>
  );
}

export function NumberPad() {
  const eraseSelected = useGameStore((s) => s.eraseSelected);
  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];

  return (
    <div className="numpad">
      {digits.map((digit) => (
        <DigitButton key={digit} digit={digit} />
      ))}
      <button
        type="button"
        data-testid="numpad-erase"
        className="numpad__erase"
        onClick={() => eraseSelected()}
      >
        Erase
      </button>
    </div>
  );
}
