import AchievementToastContainer from "./AchievementToastContainer";
import { ACHIEVEMENT_THEMES } from "../../constants/toastThemes";
import { AchievementToastProps, ToastSettings } from "../../types";
import { useStore } from "../../store/store";
import { checkTrophy } from "../../utils/utils";
import cheevoBadge from "../../assets/cheevo.png";

type AchievementToastViewProps = AchievementToastProps & {
  settings?: ToastSettings;
  disableEntryAnimation?: boolean;
};

function AchievementToast({
  settings: overrideSettings,
  disableEntryAnimation,
  title,
  description,
  points,
  badge,
}: AchievementToastViewProps) {
  const storeSettings = useStore((state) => state.settings);
  const settings = overrideSettings ?? storeSettings;
  const theme = ACHIEVEMENT_THEMES[settings.style];
  const trophy = checkTrophy(points);

  const trophyWidth = Math.round(settings.fontSize * 1.4);
  const trophyHeight = Math.round(settings.fontSize * 0.95);
  const overlayTrophyWidth = Math.round(settings.fontSize * 0.95);
  const overlayTrophyHeight = Math.round(settings.fontSize * 0.65);

  const pointsNode =
    theme.pointsMode === "gamerscore" ? (
      <span className={theme.pointsClass}>{points}G</span>
    ) : theme.pointsMode === "trophy+points" ? (
      <>
        <img src={trophy} width={trophyWidth} height={trophyHeight} alt="" />
        <span>{points}</span>
      </>
    ) : (
      <img src={trophy} width={trophyWidth} height={trophyHeight} alt="" />
    );

  const showMetaPoints =
    theme.pointsMode === "gamerscore" || theme.trophyPlacement === "meta";

  return (
    <AchievementToastContainer
      settings={settings}
      disableEntryAnimation={disableEntryAnimation}
    >
      <div className={theme.content} style={{ background: theme.background }}>
        <div className={theme.badgeWrapper}>
          <div className="relative shrink-0">
            <img
              src={badge || cheevoBadge}
              alt=""
              className={theme.badge}
            />
            {theme.trophyPlacement === "badge" && (
              <span className="pointer-events-none absolute -bottom-[0.3em] -right-[0.3em] flex h-[1.4em] w-[1.4em] items-center justify-center rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.35)] ring-1 ring-black/10">
                <img
                  src={trophy}
                  width={overlayTrophyWidth}
                  height={overlayTrophyHeight}
                  alt=""
                />
              </span>
            )}
          </div>
        </div>
        <div className={theme.body}>
          {theme.label && <span className={theme.labelClass}>{theme.label}</span>}
          <span className={theme.titleClass}>{title}</span>
          <div className={theme.metaClass}>
            <span className={theme.descriptionClass}>{description}</span>
            {showMetaPoints && (
              <span className={theme.pointsWrapperClass}>{pointsNode}</span>
            )}
          </div>
        </div>
      </div>
    </AchievementToastContainer>
  );
}

export default AchievementToast;
