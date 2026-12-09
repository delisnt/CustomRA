import { GameStatusToastProps } from "../../../types";

function PS5GameStatusStyle({
  game_title,
  game_icon,
  unlocked,
  total,
  completed,
}: GameStatusToastProps) {
  return (
    <div className="flex items-center bg-white rounded-xl shadow-xl overflow-hidden w-full h-full border border-slate-200">
      {game_icon && (
        <div className="flex items-center justify-center p-3">
          <img
            src={game_icon}
            alt={game_title}
            className="w-12 h-12 rounded-lg bg-slate-100"
          />
        </div>
      )}
      <div className="flex flex-col justify-center py-2 pr-4 min-w-0">
        <span className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">
          {completed ? "Gioco completato" : "Progresso gioco"}
        </span>
        <span className="text-slate-900 text-sm font-bold truncate">
          {game_title}
        </span>
        <span className="text-[11px] text-slate-500">
          {completed
            ? "Tutti gli obiettivi sbloccati"
            : `${unlocked}/${total} trofei`}
        </span>
      </div>
    </div>
  );
}

export default PS5GameStatusStyle;
