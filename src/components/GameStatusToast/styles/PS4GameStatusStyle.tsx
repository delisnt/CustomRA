import { GameStatusToastProps } from "../../../types";

function PS4GameStatusStyle({
  game_title,
  game_icon,
  unlocked,
  total,
  completed,
}: GameStatusToastProps) {
  return (
    <div className="flex items-center bg-[#0c1826] border-l-4 border-[#0072ce] shadow-lg overflow-hidden w-full h-full">
      {game_icon && (
        <div className="flex items-center justify-center px-3">
          <img
            src={game_icon}
            alt={game_title}
            className="w-11 h-11 rounded-sm"
          />
        </div>
      )}
      <div className="flex flex-col justify-center py-2 pr-4 min-w-0">
        <span className="text-[10px] uppercase tracking-wider text-[#0072ce] font-semibold">
          {completed ? "Gioco completato" : "Progresso gioco"}
        </span>
        <span className="text-white text-sm font-medium truncate">
          {game_title}
        </span>
        <span className="text-[11px] text-slate-300">
          {completed
            ? "Tutti gli obiettivi sbloccati"
            : `${unlocked}/${total} trofei`}
        </span>
      </div>
    </div>
  );
}

export default PS4GameStatusStyle;
