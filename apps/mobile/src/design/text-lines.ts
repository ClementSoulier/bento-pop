/** Les lignes d'un texte mesuré dans un navigateur (`text-layout.web.ts`), sans navigateur. */
export type MeasuredLine = { text: string; x: number; y: number; width: number; height: number };

/** Réunit ce qui est sur une même ligne : un mot en gras est un morceau à part. */
export function mergeLines(pieces: readonly MeasuredLine[]): MeasuredLine[] {
  const lines: MeasuredLine[] = [];
  for (const piece of pieces) {
    const last = lines.at(-1);
    if (last && Math.abs(middle(last) - middle(piece)) < Math.min(last.height, piece.height) / 2) {
      const left = Math.min(last.x, piece.x);
      const right = Math.max(last.x + last.width, piece.x + piece.width);
      const top = Math.min(last.y, piece.y);
      const bottom = Math.max(last.y + last.height, piece.y + piece.height);
      lines[lines.length - 1] = {
        text: last.text + piece.text,
        x: left,
        y: top,
        width: right - left,
        height: bottom - top,
      };
    } else lines.push(piece);
  }
  return lines;
}

/** Les mêmes lignes, au dixième de point : la place dans la page n'y compte pas. */
export function sameLines(a: readonly MeasuredLine[], b: readonly MeasuredLine[]): boolean {
  return (
    a.length === b.length &&
    a.every((line, index) => {
      const other = b[index];
      return (
        other !== undefined && line.text === other.text && Math.abs(line.width - other.width) < 0.1
      );
    })
  );
}

function middle(line: MeasuredLine): number {
  return line.y + line.height / 2;
}
