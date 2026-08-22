export type SeatStatus = "AVAILABLE" | "HELD" | "SOLD";

export type Seat = {
  number: string;
  row: number;
  column: number;
  aisleAfter: boolean;
};

const COLUMN_LABELS = ["A", "B", "C", "D", "E", "F"];

export function buildSeatMap(rows: number, columns: number): Seat[] {
  const seats: Seat[] = [];
  const aisleIndex = Math.floor(columns / 2) - 1;

  for (let row = 1; row <= rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      seats.push({
        number: `${row}${COLUMN_LABELS[column]}`,
        row,
        column,
        aisleAfter: column === aisleIndex,
      });
    }
  }
  return seats;
}

export function seatCount(rows: number, columns: number): number {
  return rows * columns;
}
