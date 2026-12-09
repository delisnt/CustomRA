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

  const pointsNode =
    theme.pointsMode === "gamerscore" ? (
      <span className={theme.pointsClass}>{points}G</span>
    ) : (
      <>
        <img
          src={trophy}
          width={theme.trophy.width}
          height={theme.trophy.height}
          alt="trophy"
        />
        {theme.pointsMode === "trophy+points" && <span>{points}</span>}
      </>
    );

  return (
    <AchievementToastContainer
      settings={settings}
      disableEntryAnimation={disableEntryAnimation}
    >
      <div className={theme.content}>
        <div className={theme.badgeWrapper}>
          <img
            src={badge || cheevoBadge}
            alt="badge"
            className={theme.badge}
          />
        </div>
        <div className={theme.body}>
          {theme.label && <span className={theme.labelClass}>{theme.label}</span>}
          <span className={theme.titleClass}>{title}</span>
          <div className={theme.metaClass}>
            {theme.pointsFirst && (
              <span className={theme.pointsWrapperClass}>{pointsNode}</span>
            )}
            <span className={theme.descriptionClass}>{description}</span>
            {!theme.pointsFirst && (
              <span className={theme.pointsWrapperClass}>{pointsNode}</span>
            )}
          </div>
        </div>
      </div>
    </AchievementToastContainer>
  );
}

export default AchievementToast;
