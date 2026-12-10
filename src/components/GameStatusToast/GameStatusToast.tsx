import AchievementToastContainer from "../AchievementToast/AchievementToastContainer";
import { GAME_STATUS_THEMES } from "../../constants/toastThemes";
import { GameStatusToastProps, ToastSettings } from "../../types";
import { useStore } from "../../store/store";

type GameStatusToastViewProps = GameStatusToastProps & {
  settings?: ToastSettings;
  disableEntryAnimation?: boolean;
};

function GameStatusToast({
  settings: overrideSettings,
  disableEntryAnimation,
  game_title,
  game_icon,
  unlocked,
  total,
  hardcore,
  completed = false,
}: GameStatusToastViewProps) {
  const storeSettings = useStore((state) => state.settings);
  const settings = overrideSettings ?? storeSettings;
  const theme = GAME_STATUS_THEMES[settings.style];
  const label = theme.label(completed);

  return (
    <AchievementToastContainer
      settings={settings}
      disableEntryAnimation={disableEntryAnimation}
    >
      <div className={theme.content} style={{ background: theme.background }}>
        {game_icon && (
          <div className={theme.badgeWrapper}>
            <img
              src={game_icon}
              alt={game_title}
              className={theme.badge}
            />
          </div>
        )}
        <div className={theme.body}>
          {(label || hardcore) && (
            <div className="flex items-center gap-[0.4em] mb-[0.25em]">
              {label && <span className={theme.labelClass}>{label}</span>}
              {hardcore && (
                <span className={theme.hardcoreClass}>Hardcore</span>
              )}
            </div>
          )}
          <span className={theme.titleClass}>
            {theme.title(game_title, completed)}
          </span>
          <span className={theme.subtitleClass}>
            {theme.subtitle(unlocked, total, completed)}
          </span>
        </div>
      </div>
    </AchievementToastContainer>
  );
}

export default GameStatusToast;
