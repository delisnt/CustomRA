import AchievementToastBody from "./AchievementToastBody";
import AchievementToastContainer from "./AchievementToastContainer";
import AchievementToastBadge from "./AchievementToastBadge";
import PS4ToastStyle from "./styles/PS4ToastStyle";
import PS5ToastStyle from "./styles/PS5ToastStyle";
import Xbox360ToastStyle from "./styles/Xbox360ToastStyle";
import { AchievementToastProps } from "../../types";
import { useStore } from "../../store/store";

function AchievementToast(props: AchievementToastProps) {
  const style = useStore((state) => state.settings.style);

  if (style === "ps4") {
    return (
      <AchievementToastContainer>
        <PS4ToastStyle {...props} />
      </AchievementToastContainer>
    );
  }

  if (style === "ps5") {
    return (
      <AchievementToastContainer>
        <PS5ToastStyle {...props} />
      </AchievementToastContainer>
    );
  }

  if (style === "xbox360") {
    return (
      <AchievementToastContainer>
        <Xbox360ToastStyle {...props} />
      </AchievementToastContainer>
    );
  }

  // "classic": layout originale, colori custom dell'utente
  return (
    <AchievementToastContainer>
      <AchievementToastBadge badge={props.badge} />
      <AchievementToastBody
        title={props.title}
        description={props.description}
        points={props.points}
      />
    </AchievementToastContainer>
  );
}

export default AchievementToast;
