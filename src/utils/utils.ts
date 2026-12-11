import bronzeTrophy from "../assets/bronze.png";
import silverTrophy from "../assets/silver.png";
import goldTrophy from "../assets/gold.png";

export type TrophyTier = "bronze" | "silver" | "gold";

/** Soglie dei gradi: 1–10 bronzo, 11–20 argento, oltre oro. */
export function trophyTier(points: number): TrophyTier {
  if (points <= 10) {
    return "bronze";
  } else if (points <= 20) {
    return "silver";
  } else {
    return "gold";
  }
}

export function checkTrophy(points: number) {
  const tier = trophyTier(points);

  if (tier === "bronze") {
    return bronzeTrophy;
  } else if (tier === "silver") {
    return silverTrophy;
  } else {
    return goldTrophy;
  }
}
