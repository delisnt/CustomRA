import AchievementToastContainer from "../AchievementToast/AchievementToastContainer";
import { GAME_STATUS_THEMES } from "../../constants/toastThemes";
import { GameStatusToastProps, ToastSettings } from "../../types";
import { useStore } from "../../store/store";
import platinumTrophy from "../../assets/platinum.png";

type GameStatusToastViewProps = GameStatusToastProps & {
  settings?: ToastSettings;
  disableEntryAnimation?: boolean;
  entryDelay?: number;
  ref?: React.Ref<HTMLDivElement>;
};

function GameStatusToast({
  settings: overrideSettings,
  disableEntryAnimation,
  entryDelay,
  ref,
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
  // Il platino compare anche senza icona del gioco: il completamento resta visibile.
  const showBadge = Boolean(game_icon) || completed;

  return (
    <AchievementToastContainer
      ref={ref}
      settings={settings}
      disableEntryAnimation={disableEntryAnimation}
      entryDelay={entryDelay}
    >
      <div
        className={`${theme.content}${completed ? ` ${theme.completedGlowClass}` : ""}`}
        style={{ background: theme.background }}
      >
        {completed && <span aria-hidden="true" className="toast-shine" />}
        {showBadge && (
          <div className={theme.badgeWrapper}>
            <div className="relative flex shrink-0 items-center justify-center">
              {game_icon && (
                <img src={game_icon} alt={game_title} className={theme.badge} />
              )}
              {completed && (
                <img
                  src={platinumTrophy}
                  alt=""
                  className={
                    game_icon
                      ? theme.platinumClass
                      : theme.platinumStandaloneClass
                  }
                />
              )}
            </div>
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
