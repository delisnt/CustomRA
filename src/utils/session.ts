/** Durata leggibile di una sessione: `meno di 1 min`, `42 min`, `1 h 05 min`. */
export function formatSessionDuration(seconds: number): string {
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  if (minutes < 1) return "meno di 1 min";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = String(minutes % 60).padStart(2, "0");
  return `${hours} h ${rest} min`;
}

/** Percentuale di completamento, 0 se il totale non è noto. */
export function completionPercent(unlocked: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((unlocked / total) * 100));
}
