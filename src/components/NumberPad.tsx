import { useGameStore } from '../state/gameStore';

export function NumberPad() {
  const enterDigit = useGameStore((s) => s.enterDigit);
  const eraseSelected = useGameStore((s) => s.eraseSelected);
  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];

  return (
    <div className="numpad">
      {digits.map((digit) => (
        <button
          key={digit}
          type="button"
          data-testid={`numpad-${digit}`}
          className="numpad__digit"
          onClick={() => enterDigit(digit)}
        >
          {digit}
        </button>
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
