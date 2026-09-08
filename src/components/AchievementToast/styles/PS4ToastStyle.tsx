import { AchievementToastProps } from "../../../types";
import { checkTrophy } from "../../../utils/utils";
import cheevoBadge from "../../../assets/cheevo.png";

function PS4ToastStyle({
  title,
  description,
  points,
  badge,
}: AchievementToastProps) {
  const trophy = checkTrophy(points);
  return (
    <div className="flex items-center bg-[#0c1826] border-l-4 border-[#0072ce] shadow-lg overflow-hidden w-full h-full">
      <div className="flex items-center justify-center px-3">
        <img
          src={badge || cheevoBadge}
          alt="badge"
          className="w-11 h-11 rounded-sm"
        />
      </div>
      <div className="flex flex-col justify-center py-2 pr-4 min-w-0">
        <span className="text-[10px] uppercase tracking-wider text-[#0072ce] font-semibold">
          Trofeo sbloccato
        </span>
        <span className="text-white text-sm font-medium truncate">{title}</span>
        <div className="flex items-center gap-1 mt-0.5">
          <img src={trophy} height={12} width={18} alt="trophy" />
          <span className="text-[11px] text-slate-300 truncate">
            {description}
          </span>
        </div>
      </div>
    </div>
  );
}

export default PS4ToastStyle;
