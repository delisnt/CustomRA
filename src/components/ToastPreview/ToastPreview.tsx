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

function PreviewFrame({
  label,
  settings,
  children,
}: {
  label: string;
  settings: ToastSettings;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-ink-700 bg-ink-950/70 p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-fg-muted">{label}</span>
        <span className="meta">
          {settings.width}×{settings.height}
        </span>
      </div>
      <div className="dot-grid flex justify-center overflow-x-auto rounded-md px-3 py-4">
        {children}
      </div>
    </div>
  );
}

function ToastPreview({ settings }: ToastPreviewProps) {
  return (
    <div className="flex flex-col gap-3">
      <PreviewFrame label="Anteprima achievement" settings={settings}>
        <AchievementToast
          {...MOCK_ACHIEVEMENT}
          settings={settings}
          disableEntryAnimation
        />
      </PreviewFrame>

      <PreviewFrame label="Anteprima stato gioco" settings={settings}>
        <GameStatusToast
          {...MOCK_GAME_STATUS}
          settings={settings}
          disableEntryAnimation
        />
      </PreviewFrame>
    </div>
  );
}

export default ToastPreview;
