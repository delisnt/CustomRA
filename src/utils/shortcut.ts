const MODIFIER_CODES = new Set([
  "ControlLeft",
  "ControlRight",
  "AltLeft",
  "AltRight",
  "ShiftLeft",
  "ShiftRight",
  "MetaLeft",
  "MetaRight",
]);

type KeyEventLike = Pick<
  KeyboardEvent,
  "code" | "ctrlKey" | "altKey" | "shiftKey" | "metaKey"
>;

/**
 * Trasforma la pressione di un tasto nel testo che il backend sa leggere
 * (es. `Ctrl+Shift+KeyP`, `F10`). Restituisce `null` finché è premuto solo un
 * modificatore: la combo è completa quando arriva il tasto vero.
 */
export function shortcutFromEvent(event: KeyEventLike): string | null {
  if (!event.code || MODIFIER_CODES.has(event.code)) return null;

  const parts: string[] = [];
  if (event.ctrlKey) parts.push("Ctrl");
  if (event.altKey) parts.push("Alt");
  if (event.shiftKey) parts.push("Shift");
  if (event.metaKey) parts.push("Super");
  parts.push(event.code);
  return parts.join("+");
}

/** Nome leggibile per la UI: `Ctrl+Shift+KeyP` diventa `Ctrl+Shift+P`. */
export function formatShortcut(text: string): string {
  return text
    .split("+")
    .map((part) => {
      if (part === "Super") return "Win";
      return part.replace(/^Key(?=[A-Z]$)/, "").replace(/^Digit(?=\d$)/, "");
    })
    .join("+");
}
