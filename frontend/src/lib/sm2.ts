export const grades = ["Errei", "Difícil", "Bom", "Fácil"] as const;
export type Grade = typeof grades[number];
type Card = { front: string; back: string };
export type ScheduledCard = Card & {
  cardId: string;
  deckId: string;
  nextReviewAt: number;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  lapses: number;
  lastGrade: Grade | null;
};
export type Book = { cards: ScheduledCard[]; introduced: number[] };

export function midnight(now: number, days = 0) {
  const date = new Date(now);
  return date.setHours(24 * days, 0, 0, 0);
}

export function graded(card: ScheduledCard, grade: Grade, now: number): ScheduledCard {
  const { intervalDays: days, easeFactor: ef, repetitions } = card;
  let interval: number;
  let easeFactor = ef;
  switch (grade) {
    case "Errei":
      interval = 1;
      easeFactor -= 0.2;
      break;
    case "Difícil":
      interval = days * 1.2;
      easeFactor -= 0.15;
      break;
    case "Bom":
      interval = repetitions === 0 ? 1 : repetitions === 1 ? 6 : days * ef;
      break;
    case "Fácil":
      interval = card.lastGrade === null ? 4 : days * ef * 1.3;
      easeFactor += 0.15;
  }
  const intervalDays = Math.min(365000, Math.max(1, Math.round(interval)));
  return {
    ...card, intervalDays, lastGrade: grade, easeFactor: Math.max(1.3, easeFactor),
    repetitions: grade === "Errei" ? 0 : repetitions + 1,
    lapses: card.lapses + Number(grade === "Errei"),
    nextReviewAt: midnight(now, intervalDays),
  };
}

export function reconcile(book: Book, deckId: string, items: Card[], now: number, makeId: () => string): Book {
  const old = book.cards.filter(c => c.deckId === deckId);
  const cards = book.cards.filter(c => c.deckId !== deckId);
  for (const { front, back } of items) {
    const index = old.findIndex(c => c.front === front && c.back === back);
    cards.push(index >= 0 ? old.splice(index, 1)[0] : {
      front, back, deckId, cardId: makeId(), nextReviewAt: now,
      intervalDays: 0, easeFactor: 2.5, repetitions: 0, lapses: 0, lastGrade: null,
    });
  }
  return { ...book, cards };
}

function introducedToday(book: Book, now: number) {
  const start = midnight(now);
  return book.introduced.filter(time => midnight(time) === start);
}

export function dailyQueue(book: Book, now: number) {
  const end = midnight(now, 1);
  const due = book.cards.filter(c => c.nextReviewAt < end);
  const remaining = Math.max(0, 12 - introducedToday(book, now).length);
  return [
    ...due.filter(c => c.lastGrade !== null).sort((a,b) => a.nextReviewAt - b.nextReviewAt),
    ...due.filter(c => c.lastGrade === null).slice(0, remaining),
  ];
}

export function record(book: Book, id: string, grade: Grade, now: number): Book {
  const card = dailyQueue(book, now).find(c => c.cardId === id);
  if (!card) throw new Error("Cartão fora da fila");
  const introduced = introducedToday(book, now);
  if (card.lastGrade === null) introduced.push(now);
  return { introduced, cards: book.cards.map(c => c === card ? graded(c, grade, now) : c) };
}
