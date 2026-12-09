import ToastQueue from "../components/ToastQueue/ToastQueue";
import { useAchievement } from "../hooks/useAchievements";
import { useGameStatus } from "../hooks/useGameStatus";
import { useToastSettingsSync } from "../hooks/useToastSettingsSync";

function Overlay() {
  useAchievement();
  useGameStatus();
  useToastSettingsSync();
  return <ToastQueue />;
}

export default Overlay;
