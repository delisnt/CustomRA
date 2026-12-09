import { motion } from "framer-motion";
import { useStore } from "../../store/store";
import { ToastSettings } from "../../types";

type AchievementToastContainerProps = {
  children: React.ReactNode;
  settings?: ToastSettings;
  disableEntryAnimation?: boolean; // true per anteprime statiche (es. Impostazioni)
};

function getSlideDirection(position: ToastSettings["position"]) {
  switch (position) {
    case "top-left":
    case "bottom-left":
    case "left":
      return { x: -400 };
    case "top-right":
    case "bottom-right":
    case "right":
      return { x: 400 };
    case "top":
      return { y: -400 };
    case "bottom":
      return { y: 400 };
    default:
      return { x: -400 };
  }
}

function AchievementToastContainer({
  children,
  settings: overrideSettings,
  disableEntryAnimation = false,
}: AchievementToastContainerProps) {
  const storeSettings = useStore((state) => state.settings);
  const settings = overrideSettings ?? storeSettings;

  const style: React.CSSProperties = {
    backgroundColor: settings.backgroundColor,
    color: settings.textColor,
    fontSize: settings.fontSize,
    width: settings.width,
    height: settings.height,
  };

  const offscreen = getSlideDirection(settings.position);
  const onscreen = "x" in offscreen ? { x: 0 } : { y: 0 };
  const initialState = disableEntryAnimation ? onscreen : offscreen;

  return (
    <motion.div
      initial={initialState}
      animate={onscreen}
      exit={offscreen}
      transition={{ duration: 0.5 }}
      className="flex shadow-[9px_8px_9px_-7px_rgba(0,_0,_0,_0.8)] gap-3"
      style={style}
    >
      {children}
    </motion.div>
  );
}

export default AchievementToastContainer;
