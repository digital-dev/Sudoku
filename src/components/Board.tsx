import { Cell } from './Cell';

export function Board() {
  const rows = Array.from({ length: 9 }, (_, r) => r);
  const cols = Array.from({ length: 9 }, (_, c) => c);

  return (
    <div className="board">
      {rows.map((row) => (
        <div className="board__row" key={row}>
          {cols.map((col) => (
            <Cell key={`${row}-${col}`} row={row} col={col} />
          ))}
        </div>
      ))}
    </div>
  );
}
