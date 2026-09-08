import { AchievementToastProps } from "../../../types";
import { checkTrophy } from "../../../utils/utils";
import cheevoBadge from "../../../assets/cheevo.png";

function PS5ToastStyle({
  title,
  description,
  points,
  badge,
}: AchievementToastProps) {
  const trophy = checkTrophy(points);
  return (
    <div className="flex items-center bg-white rounded-xl shadow-xl overflow-hidden w-full h-full border border-slate-200">
      <div className="flex items-center justify-center p-3">
        <img
          src={badge || cheevoBadge}
          alt="badge"
          className="w-12 h-12 rounded-lg bg-slate-100"
        />
      </div>
      <div className="flex flex-col justify-center py-2 pr-4 min-w-0">
        <span className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">
          Trofeo ottenuto
        </span>
        <span className="text-slate-900 text-sm font-bold truncate">
          {title}
        </span>
        <div className="flex items-center gap-1 mt-0.5">
          <img src={trophy} height={12} width={18} alt="trophy" />
          <span className="text-[11px] text-slate-500 truncate">
            {description}
          </span>
        </div>
      </div>
    </div>
  );
}

export default PS5ToastStyle;
