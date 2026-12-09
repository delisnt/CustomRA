import AchievementToastContainer from "../AchievementToast/AchievementToastContainer";
import GameStatusToastBody from "./GameStatusToastBody";
import PS4GameStatusStyle from "./styles/PS4GameStatusStyle";
import PS5GameStatusStyle from "./styles/PS5GameStatusStyle";
import Xbox360GameStatusStyle from "./styles/Xbox360GameStatusStyle";
import { GameStatusToastProps } from "../../types";
import { useStore } from "../../store/store";

function GameStatusToast(props: GameStatusToastProps) {
  const style = useStore((state) => state.settings.style);

  if (style === "ps4") {
    return (
      <AchievementToastContainer>
        <PS4GameStatusStyle {...props} />
      </AchievementToastContainer>
    );
  }

  if (style === "ps5") {
    return (
      <AchievementToastContainer>
        <PS5GameStatusStyle {...props} />
      </AchievementToastContainer>
    );
  }

  if (style === "xbox360") {
    return (
      <AchievementToastContainer>
        <Xbox360GameStatusStyle {...props} />
      </AchievementToastContainer>
    );
  }

  // "classic": layout originale
  return (
    <AchievementToastContainer>
      <GameStatusToastBody
        game_id={props.game_id}
        game_title={props.game_title}
        game_icon={props.game_icon}
        unlocked={props.unlocked}
        total={props.total}
        completed={props.completed}
      />
    </AchievementToastContainer>
  );
}

export default GameStatusToast;
