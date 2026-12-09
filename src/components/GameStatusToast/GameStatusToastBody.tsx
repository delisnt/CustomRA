import { GameStatusToastProps } from "../../types";

function GameStatusToastBody({
  game_title,
  game_icon,
  unlocked,
  total,
  completed,
}: GameStatusToastProps) {
  return (
    <div className="flex items-center gap-3">
      {game_icon && (
        <img src={game_icon} alt={game_title} className="w-10 h-10 rounded" />
      )}
      <div className="flex flex-col justify-center">
        <span className="text-sm">
          {completed ? `${game_title} completato!` : game_title}
        </span>
        <span className="text-xs truncate">
          {completed
            ? `Tutti gli obiettivi sbloccati (${unlocked}/${total})`
            : `${unlocked}/${total} obiettivi sbloccati`}
        </span>
      </div>
    </div>
  );
}

export default GameStatusToastBody;
