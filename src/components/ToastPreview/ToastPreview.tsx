import AchievementToastContainer from "../AchievementToast/AchievementToastContainer";
import AchievementToastBadge from "../AchievementToast/AchievementToastBadge";
import AchievementToastBody from "../AchievementToast/AchievementToastBody";
import PS4ToastStyle from "../AchievementToast/styles/PS4ToastStyle";
import PS5ToastStyle from "../AchievementToast/styles/PS5ToastStyle";
import Xbox360ToastStyle from "../AchievementToast/styles/Xbox360ToastStyle";
import GameStatusToastBody from "../GameStatusToast/GameStatusToastBody";
import PS4GameStatusStyle from "../GameStatusToast/styles/PS4GameStatusStyle";
import PS5GameStatusStyle from "../GameStatusToast/styles/PS5GameStatusStyle";
import Xbox360GameStatusStyle from "../GameStatusToast/styles/Xbox360GameStatusStyle";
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
};

function ToastPreview({ settings }: ToastPreviewProps) {
  const renderAchievementContent = () => {
    switch (settings.style) {
      case "ps4":
        return <PS4ToastStyle {...MOCK_ACHIEVEMENT} />;
      case "ps5":
        return <PS5ToastStyle {...MOCK_ACHIEVEMENT} />;
      case "xbox360":
        return <Xbox360ToastStyle {...MOCK_ACHIEVEMENT} />;
      default:
        return (
          <>
            <AchievementToastBadge badge={MOCK_ACHIEVEMENT.badge} />
            <AchievementToastBody
              title={MOCK_ACHIEVEMENT.title}
              description={MOCK_ACHIEVEMENT.description}
              points={MOCK_ACHIEVEMENT.points}
            />
          </>
        );
    }
  };

  const renderGameStatusContent = () => {
    switch (settings.style) {
      case "ps4":
        return <PS4GameStatusStyle {...MOCK_GAME_STATUS} />;
      case "ps5":
        return <PS5GameStatusStyle {...MOCK_GAME_STATUS} />;
      case "xbox360":
        return <Xbox360GameStatusStyle {...MOCK_GAME_STATUS} />;
      default:
        return <GameStatusToastBody {...MOCK_GAME_STATUS} />;
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold text-slate-700">
          Anteprima Achievement
        </span>
        <div className="bg-slate-800 p-6 rounded flex items-start">
          <AchievementToastContainer settings={settings} disableEntryAnimation>
            {renderAchievementContent()}
          </AchievementToastContainer>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold text-slate-700">
          Anteprima Stato Gioco
        </span>
        <div className="bg-slate-800 p-6 rounded flex items-start">
          <AchievementToastContainer settings={settings} disableEntryAnimation>
            {renderGameStatusContent()}
          </AchievementToastContainer>
        </div>
      </div>
    </div>
  );
}

export default ToastPreview;
