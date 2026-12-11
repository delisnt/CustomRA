import { useState } from "react";
import AchievementToast from "../AchievementToast/AchievementToast";
import GameStatusToast from "../GameStatusToast/GameStatusToast";
import { ToastSettings } from "../../types";

type ToastPreviewProps = {
  settings: ToastSettings;
};

const MOCK_ACHIEVEMENT = {
  title: "Anteprima Achievement",
  description: "Ecco come apparirà il toast",
  points: 10,
  badge: undefined,
};

const MOCK_GAME_STATUS = {
  game_id: 0,
  game_title: "Gioco di Esempio",
  game_icon: "https://media.retroachievements.org/Images/126543.png",
  unlocked: 12,
  total: 40,
  hardcore: false,
};

const PREVIEW_TABS = [
  { id: "achievement", label: "Achievement" },
  { id: "game-status", label: "Stato gioco" },
] as const;

type PreviewTab = (typeof PREVIEW_TABS)[number]["id"];

function ToastPreview({ settings }: ToastPreviewProps) {
  const [tab, setTab] = useState<PreviewTab>("achievement");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded border border-ink-600 bg-ink-950 p-0.5">
          {PREVIEW_TABS.map((option) => {
            const active = tab === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => setTab(option.id)}
                className={`rounded px-2.5 py-1 text-[11px] transition-colors ${
                  active
                    ? "bg-ink-800 text-gold"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        <span className="meta">
          {settings.width}×{settings.height}
        </span>
      </div>

      <div
        className="flex justify-center overflow-x-auto rounded border border-ink-700 bg-[#1a1a1a] px-3 py-4"
        style={{ minHeight: settings.height + 32 }}
      >
        {tab === "achievement" ? (
          <AchievementToast
            {...MOCK_ACHIEVEMENT}
            settings={settings}
            disableEntryAnimation
          />
        ) : (
          <GameStatusToast
            {...MOCK_GAME_STATUS}
            settings={settings}
            disableEntryAnimation
          />
        )}
      </div>
    </div>
  );
}

export default ToastPreview;
