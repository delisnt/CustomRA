import { motion, useReducedMotion } from "framer-motion";
import { useStore } from "../../store/store";
import { ToastSettings } from "../../types";
import { resolveToastColors } from "../../constants/toastThemes";

type AchievementToastContainerProps = {
  children: React.ReactNode;
  settings?: ToastSettings;
  disableEntryAnimation?: boolean; // true per anteprime statiche (es. Impostazioni)
};

const SLIDE_DISTANCE = 48;
const EASE = [0.16, 1, 0.3, 1] as const;

function getSlideDirection(position: ToastSettings["position"]) {
  switch (position) {
    case "top-left":
    case "bottom-left":
    case "left":
      return { x: -SLIDE_DISTANCE };
    case "top-right":
    case "bottom-right":
    case "right":
      return { x: SLIDE_DISTANCE };
    case "top":
      return { y: -SLIDE_DISTANCE };
    case "bottom":
      return { y: SLIDE_DISTANCE };
    default:
      return { x: -SLIDE_DISTANCE };
  }
}

function AchievementToastContainer({
  children,
  settings: overrideSettings,
  disableEntryAnimation = false,
}: AchievementToastContainerProps) {
  const storeSettings = useStore((state) => state.settings);
  const settings = overrideSettings ?? storeSettings;
  const reduceMotion = useReducedMotion();

  // Spazio e badge derivano da altezza e font scelti, così i temi console non
  // restano a misure fisse. I testi usano em e seguono fontSize da soli.
  const pad = Math.round(
    Math.min(Math.max(settings.height * 0.14, 6), settings.fontSize * 0.85),
  );
  const badge = Math.max(
    20,
    Math.round(
      Math.min(
        settings.height - pad * 2,
        settings.fontSize * 3.1,
      ),
    ),
  );

  const colors = resolveToastColors(settings);

  const style = {
    width: settings.width,
    height: settings.height,
    fontSize: settings.fontSize,
    "--toast-pad": `${pad}px`,
    "--toast-badge": `${badge}px`,
    "--toast-bg": colors.backgroundColor,
    "--toast-text": colors.textColor,
    "--toast-accent": colors.accentColor,
  } as React.CSSProperties;

  const offscreen = getSlideDirection(settings.position);
  const onscreen = "x" in offscreen ? { x: 0 } : { y: 0 };

  const initial = disableEntryAnimation
    ? false
    : reduceMotion
      ? { opacity: 0 }
      : { ...offscreen, opacity: 0 };

  return (
    <motion.div
      initial={initial}
      animate={{ ...onscreen, opacity: 1 }}
      exit={
        reduceMotion ? { opacity: 0 } : { ...offscreen, opacity: 0 }
      }
      transition={{ duration: 0.35, ease: EASE }}
      style={style}
    >
      {children}
    </motion.div>
  );
}

export default AchievementToastContainer;
