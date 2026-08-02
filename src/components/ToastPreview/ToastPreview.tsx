import AchievementToastContainer from "../AchievementToast/AchievementToastContainer";
import AchievementToastBadge from "../AchievementToast/AchievementToastBadge";
import AchievementToastBody from "../AchievementToast/AchievementToastBody";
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

function ToastPreview({ settings }: ToastPreviewProps) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-semibold text-slate-700">Anteprima</span>
      <div className="bg-slate-800 p-6 rounded flex items-start">
        <AchievementToastContainer settings={settings}>
          <AchievementToastBadge badge={MOCK_ACHIEVEMENT.badge} />
          <AchievementToastBody
            title={MOCK_ACHIEVEMENT.title}
            description={MOCK_ACHIEVEMENT.description}
            points={MOCK_ACHIEVEMENT.points}
          />
        </AchievementToastContainer>
      </div>
    </div>
  );
}

export default ToastPreview;
