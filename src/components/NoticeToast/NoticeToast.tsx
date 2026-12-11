import AchievementToastContainer from "../AchievementToast/AchievementToastContainer";
import { GAME_STATUS_THEMES } from "../../constants/toastThemes";
import { ToastSettings } from "../../types";
import { useStore } from "../../store/store";

type NoticeToastProps = {
  title: string;
  text: string;
  settings?: ToastSettings;
  disableEntryAnimation?: boolean;
  entryDelay?: number;
  ref?: React.Ref<HTMLDivElement>;
};

/**
 * Avviso generico dell'app nell'overlay (passaggio in overlay, pannello non
 * disponibile). Riusa il tema del toast di stato gioco, quindi segue lo stile
 * scelto dall'utente.
 */
function NoticeToast({
  title,
  text,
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
          <span className={theme.titleClass}>{title}</span>
          <span className={theme.subtitleClass}>{text}</span>
        </div>
      </div>
    </AchievementToastContainer>
  );
}

export default NoticeToast;
