import ToastQueue from "../components/ToastQueue/ToastQueue";
import { useAchievement } from "../hooks/useAchievement";
import { useGameStatus } from "../hooks/useGameStatus";
import { useGameCompleted } from "../hooks/useGameCompleted";
import { useToastSettingsSync } from "../hooks/useToastSettingsSync";
import { useToastAutoDismiss } from "../hooks/useToastAutoDismiss";

function Overlay() {
  useAchievement();
  useGameStatus();
  useGameCompleted();
  useToastSettingsSync();
  useToastAutoDismiss();
  return <ToastQueue />;
}

export default Overlay;
