import { AchievementToastProps } from "../../../types";
import cheevoBadge from "../../../assets/cheevo.png";

function Xbox360ToastStyle({
  title,
  description,
  points,
  badge,
}: AchievementToastProps) {
  return (
    <div className="flex items-center bg-black shadow-lg overflow-hidden w-full h-full border-t-2 border-[#6ba539]">
      <div className="flex items-center justify-center px-3">
        <img src={badge || cheevoBadge} alt="badge" className="w-11 h-11" />
      </div>
      <div className="flex flex-col justify-center py-2 pr-4 min-w-0">
        <span className="text-[10px] uppercase tracking-wider text-[#6ba539] font-bold">
          Obiettivo sbloccato
        </span>
        <span className="text-white text-sm font-medium truncate">{title}</span>
        <div className="flex items-center gap-1 mt-0.5">
          <span className="text-[#6ba539] text-xs font-bold">{points}G</span>
          <span className="text-[11px] text-slate-400 truncate">
            {description}
          </span>
        </div>
      </div>
    </div>
  );
}

export default Xbox360ToastStyle;
