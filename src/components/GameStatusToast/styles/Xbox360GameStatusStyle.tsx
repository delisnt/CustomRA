import { GameStatusToastProps } from "../../../types";

function Xbox360GameStatusStyle({
  game_title,
  game_icon,
  unlocked,
  total,
  completed,
}: GameStatusToastProps) {
  return (
    <div className="flex items-center bg-black shadow-lg overflow-hidden w-full h-full border-t-2 border-[#6ba539]">
      {game_icon && (
        <div className="flex items-center justify-center px-3">
          <img src={game_icon} alt={game_title} className="w-11 h-11" />
        </div>
      )}
      <div className="flex flex-col justify-center py-2 pr-4 min-w-0">
        <span className="text-[10px] uppercase tracking-wider text-[#6ba539] font-bold">
          {completed ? "Completato" : "Progresso"}
        </span>
        <span className="text-white text-sm font-medium truncate">
          {game_title}
        </span>
        <span className="text-[11px] text-slate-400">
          {completed
            ? "Tutti gli obiettivi sbloccati"
            : `${unlocked}/${total} obiettivi`}
        </span>
      </div>
    </div>
  );
}

export default Xbox360GameStatusStyle;
