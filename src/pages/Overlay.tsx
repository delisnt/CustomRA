import ToastQueue from "../components/ToastQueue/ToastQueue";
import { useAchievement } from "../hooks/useAchievement";
import { useGameStatus } from "../hooks/useGameStatus";
import { useGameCompleted } from "../hooks/useGameCompleted";
import { useOverlayNotice } from "../hooks/useOverlayNotice";
import { useNotificationsMuted } from "../hooks/useNotificationsMuted";
import { useToastSettingsSync } from "../hooks/useToastSettingsSync";
import { useToastAutoDismiss } from "../hooks/useToastAutoDismiss";

function Overlay() {
  useAchievement();
  useGameStatus();
  useGameCompleted();
  useOverlayNotice();
  useNotificationsMuted();
  useToastSettingsSync();
  useToastAutoDismiss();
  return <ToastQueue />;
}

export default Overlay;
