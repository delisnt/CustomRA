import ToastQueue from "../components/ToastQueue/ToastQueue";
import { useAchievement } from "../hooks/useAchievements";
import { useGameStatus } from "../hooks/useGameStatus";
import { useToastSettingsSync } from "../hooks/useToastSettingsSync";
import { useToastAutoDismiss } from "../hooks/useToastAutoDismiss";

function Overlay() {
  useAchievement();
  useGameStatus();
  useToastSettingsSync();
  useToastAutoDismiss();
  return <ToastQueue />;
}

export default Overlay;
