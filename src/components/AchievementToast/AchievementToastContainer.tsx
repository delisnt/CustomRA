import { motion, useReducedMotion } from "framer-motion";
import { useStore } from "../../store/store";
import { ToastSettings } from "../../types";
import {
  resolveToastColors,
  TOAST_MOTION,
} from "../../constants/toastThemes";

type AchievementToastContainerProps = {
  children: React.ReactNode;
  settings?: ToastSettings;
  disableEntryAnimation?: boolean; // true per anteprime statiche (es. Impostazioni)
  /** Ritardo di ingresso in secondi, per scaglionare arrivi simultanei. */
  entryDelay?: number;
  /** Usato da AnimatePresence (popLayout) per misurare la card in uscita. */
  ref?: React.Ref<HTMLDivElement>;
};

/** Direzione unitaria del lato da cui entra il toast. */
function getSlideVector(position: ToastSettings["position"]) {
  switch (position) {
    case "top-left":
    case "bottom-left":
    case "left":
      return { x: -1, y: 0 };
    case "top-right":
    case "bottom-right":
    case "right":
      return { x: 1, y: 0 };
    case "top":
      return { x: 0, y: -1 };
    case "bottom":
      return { x: 0, y: 1 };
    default:
      return { x: -1, y: 0 };
  }
}

function AchievementToastContainer({
  children,
  settings: overrideSettings,
  disableEntryAnimation = false,
  entryDelay = 0,
  ref,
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

  const motionSpec = TOAST_MOTION[settings.style] ?? TOAST_MOTION.classic;
  const direction = getSlideVector(settings.position);
  const offscreen = {
    x: direction.x * motionSpec.distance,
    y: direction.y * motionSpec.distance,
  };
  const delay = reduceMotion ? 0 : entryDelay;

  const initial = disableEntryAnimation
    ? false
    : reduceMotion
      ? { opacity: 0 }
      : { ...offscreen, scale: motionSpec.scale, opacity: 0 };

  return (
    <motion.div
      ref={ref}
      layout={!reduceMotion}
      initial={initial}
      animate={{ x: 0, y: 0, scale: 1, opacity: 1 }}
      exit={
        reduceMotion
          ? { opacity: 0, transition: { duration: 0.15 } }
          : {
              ...offscreen,
              scale: motionSpec.scale,
              opacity: 0,
              transition: {
                duration: motionSpec.exitDuration,
                ease: "easeOut",
              },
            }
      }
      transition={{
        duration: reduceMotion ? 0.15 : motionSpec.duration,
        ease: reduceMotion ? "easeOut" : motionSpec.ease,
        delay,
      }}
      style={style}
    >
      {children}
    </motion.div>
  );
}

export default AchievementToastContainer;
