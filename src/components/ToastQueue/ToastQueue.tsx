import { AnimatePresence } from "framer-motion";
import { useStore } from "../../store/store";
import AchievementToast from "../AchievementToast/AchievementToast";
import GameStatusToast from "../GameStatusToast/GameStatusToast";
import NoticeToast from "../NoticeToast/NoticeToast";
import { ToastSettings } from "../../types";

function getPositionStyle(settings: ToastSettings): React.CSSProperties {
  const base: React.CSSProperties = { position: "fixed" };

  switch (settings.position) {
    case "top-left":
      return { ...base, top: settings.offsetY, left: settings.offsetX };
    case "top-right":
      return { ...base, top: settings.offsetY, right: settings.offsetX };
    case "bottom-left":
      return { ...base, bottom: settings.offsetY, left: settings.offsetX };
    case "bottom-right":
      return { ...base, bottom: settings.offsetY, right: settings.offsetX };
    case "top":
      return {
        ...base,
        top: settings.offsetY,
        left: "50%",
        transform: "translateX(-50%)",
      };
    case "bottom":
      return {
        ...base,
        bottom: settings.offsetY,
        left: "50%",
        transform: "translateX(-50%)",
      };
    case "left":
      return {
        ...base,
        left: settings.offsetX,
        top: "50%",
        transform: "translateY(-50%)",
      };
    case "right":
      return {
        ...base,
        right: settings.offsetX,
        top: "50%",
        transform: "translateY(-50%)",
      };
    default:
      return { ...base, top: settings.offsetY, left: settings.offsetX };
  }
}

function ToastQueue() {
  const queue = useStore((state) => state.queue);
  const settings = useStore((state) => state.settings);
  const positionStyle = getPositionStyle(settings);

  return (
    <div className="flex flex-col gap-2 bg-transparent" style={positionStyle}>
      <AnimatePresence mode="popLayout">
        {queue.map((item, index) => {
          // Arrivi simultanei scaglionati; oltre il quarto il ritardo non cresce.
          const entryDelay = Math.min(index, 3) * 0.07;

          if (item.kind === "achievement") {
            return (
              <AchievementToast
                key={item.toastId}
                title={item.data.title}
                description={item.data.description}
                points={item.data.points}
                badge={item.data.badge}
                entryDelay={entryDelay}
              />
            );
          }

          if (item.kind === "notice") {
            return (
              <NoticeToast
                key={item.toastId}
                title={item.data.title}
                text={item.data.text}
                entryDelay={entryDelay}
              />
            );
          }

          return (
            <GameStatusToast
              key={item.toastId}
              game_id={item.data.game_id}
              game_title={item.data.game_title}
              game_icon={item.data.game_icon}
              unlocked={item.data.unlocked}
              total={item.data.total}
              hardcore={item.data.hardcore}
              completed={item.kind === "game-completed"}
              entryDelay={entryDelay}
            />
          );
        })}
      </AnimatePresence>
    </div>
  );
}

export default ToastQueue;
