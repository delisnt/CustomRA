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

function ToastPreview({ settings }: ToastPreviewProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold text-slate-700">
          Anteprima Achievement
        </span>
        <div className="bg-slate-800 p-6 rounded flex items-start">
          <AchievementToast
            {...MOCK_ACHIEVEMENT}
            settings={settings}
            disableEntryAnimation
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold text-slate-700">
          Anteprima Stato Gioco
        </span>
        <div className="bg-slate-800 p-6 rounded flex items-start">
          <GameStatusToast
            {...MOCK_GAME_STATUS}
            settings={settings}
            disableEntryAnimation
          />
        </div>
      </div>
    </div>
  );
}

export default ToastPreview;
