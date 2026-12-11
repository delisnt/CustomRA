import AchievementToastContainer from "../AchievementToast/AchievementToastContainer";
import { GAME_STATUS_THEMES } from "../../constants/toastThemes";
import { ToastSettings } from "../../types";
import { useStore } from "../../store/store";

type NoticeToastProps = {
  /** Combo che apre il pannello, mostrata nel testo (es. "F10"). */
  hotkey: string;
  settings?: ToastSettings;
  disableEntryAnimation?: boolean;
  entryDelay?: number;
  ref?: React.Ref<HTMLDivElement>;
};

/**
 * Avviso di passaggio in overlay: compare quando parte un gioco e la finestra
 * principale cede il posto al pannello. Riusa il tema del toast di stato gioco,
 * quindi segue lo stile scelto dall'utente.
 */
function NoticeToast({
  hotkey,
  settings: overrideSettings,
  disableEntryAnimation,
  entryDelay,
  ref,
}: NoticeToastProps) {
  const storeSettings = useStore((state) => state.settings);
  const settings = overrideSettings ?? storeSettings;
  const theme = GAME_STATUS_THEMES[settings.style];

  return (
    <AchievementToastContainer
      ref={ref}
      settings={settings}
      disableEntryAnimation={disableEntryAnimation}
      entryDelay={entryDelay}
    >
      <div className={theme.content} style={{ background: theme.background }}>
        <div className={theme.body}>
          <span className={theme.titleClass}>RAbuddy è passato in overlay</span>
          <span className={theme.subtitleClass}>
            Premi {hotkey} per aprire il pannello
          </span>
        </div>
      </div>
    </AchievementToastContainer>
  );
}

export default NoticeToast;
