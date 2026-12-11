import { useState } from "react";
import {
  UI_SCHEMES,
  currentScheme,
  saveScheme,
  type UiScheme,
} from "../../utils/uiTheme";

function ThemeSettings() {
  const [scheme, setScheme] = useState<UiScheme>(() => currentScheme());

  const choose = (next: UiScheme) => {
    setScheme(next);
    void saveScheme(next);
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        role="radiogroup"
        aria-label="Tema dell'interfaccia"
        className="grid gap-2 sm:grid-cols-3"
      >
        {UI_SCHEMES.map((option) => {
          const active = scheme === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => choose(option.id)}
              className={`flex flex-col gap-1 rounded border px-3 py-2 text-left transition-colors ${
                active
                  ? "border-gold bg-gold/10"
                  : "border-ink-600 bg-ink-950 hover:border-ink-500"
              }`}
            >
              <span className="flex items-center gap-2 text-sm">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    active ? "bg-gold" : "bg-ink-500"
                  }`}
                />
                {option.label}
              </span>
              <span className="text-[11px] text-fg-muted">
                {option.description}
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-xs text-fg-faint">
        Il tema si applica subito e resta salvato. L'overlay dei toast non
        cambia.
      </p>
    </div>
  );
}

export default ThemeSettings;
