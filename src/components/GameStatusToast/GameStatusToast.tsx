import AchievementToastContainer from "../AchievementToast/AchievementToastContainer";
import GameStatusToastBody from "./GameStatusToastBody";
import { GameStatusToastProps } from "../../types";

function GameStatusToast({
  game_title,
  game_id,
  game_icon,
  unlocked,
  total,
}: GameStatusToastProps) {
  return (
    <AchievementToastContainer>
      <GameStatusToastBody
        game_id={game_id}
        game_title={game_title}
        game_icon={game_icon}
        unlocked={unlocked}
        total={total}
      />
    </AchievementToastContainer>
  );
}

export default GameStatusToast;
