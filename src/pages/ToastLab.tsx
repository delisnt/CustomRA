import AchievementToast from "../components/AchievementToast/AchievementToast";
import GameStatusToast from "../components/GameStatusToast/GameStatusToast";
import {
  DEFAULT_TOAST_SETTINGS,
  ToastSettings,
  ToastStyleKind,
} from "../types";
import cheevoBadge from "../assets/cheevo.png";
import { TOAST_STYLE_COLORS } from "../constants/toastThemes";

/**
 * Banco di prova visivo per i toast, disponibile solo in sviluppo su
 * `/toast-lab`. Serve a confrontare gli stili e a controllare gli screenshot
 * senza avviare l'emulatore.
 */

const STYLES: { id: ToastStyleKind; name: string }[] = [
  { id: "classic", name: "Classico" },
  { id: "ra", name: "RetroAchievements" },
  { id: "ps4", name: "PlayStation 4" },
  { id: "ps5", name: "PlayStation 5" },
  { id: "xbox360", name: "Xbox 360" },
];

const SIZES: { name: string; fontSize: number; width: number; height: number }[] =
  [
    { name: "Predefinito", fontSize: 14, width: 384, height: 64 },
    { name: "Grande", fontSize: 18, width: 460, height: 84 },
    { name: "Piccolo", fontSize: 11, width: 320, height: 52 },
  ];

const ACHIEVEMENT = {
  title: "Il primo passo",
  description: "Completa il tutorial senza perdere vite",
  points: 25,
  badge: cheevoBadge,
};

const GAME = {
  game_id: 1,
  game_title: "Chrono Trigger",
  game_icon: "https://media.retroachievements.org/Images/126543.png",
  unlocked: 12,
  total: 40,
  hardcore: true,
};

function settingsFor(
  style: ToastStyleKind,
  fontSize: number,
  width: number,
  height: number,
): ToastSettings {
  return {
    ...DEFAULT_TOAST_SETTINGS,
    style,
    ...TOAST_STYLE_COLORS[style],
    fontSize,
    width,
    height,
  };
}

function SizeRow({
  style,
  fontSize,
  width,
  height,
}: {
  style: ToastStyleKind;
  fontSize: number;
  width: number;
  height: number;
}) {
  const settings = settingsFor(style, fontSize, width, height);
  return (
    <div className="flex flex-wrap items-center gap-6">
      <AchievementToast
        {...ACHIEVEMENT}
        settings={settings}
        disableEntryAnimation
      />
      <GameStatusToast {...GAME} settings={settings} disableEntryAnimation />
    </div>
  );
}

function StyleSection({ style, name }: { style: ToastStyleKind; name: string }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="border-b border-accent/80 pb-1 font-display text-sm font-normal text-accent">
        {name}
      </h2>
      <div className="flex flex-col gap-5">
        {SIZES.map((size) => (
          <div key={size.name} className="flex flex-col gap-1.5">
            <span className="font-mono text-[11px] text-fg-faint">
              {size.name} · {size.width}×{size.height}, font {size.fontSize}
            </span>
            <SizeRow
              style={style}
              fontSize={size.fontSize}
              width={size.width}
              height={size.height}
            />
          </div>
        ))}
      </div>
    </section>
  );
}

function ToastLab() {
  const only = new URLSearchParams(window.location.search).get("style");
  const styles = only ? STYLES.filter((s) => s.id === only) : STYLES;

  return (
    <div className="min-h-screen bg-ink-900 p-10 text-fg">
      <header className="mb-10">
        <h1 className="font-display text-lg font-normal text-accent">
          Banco di prova dei toast
        </h1>
        <p className="text-sm text-fg-muted">
          Solo in sviluppo. Ogni stile è mostrato a tre dimensioni.
        </p>
      </header>

      <div className="flex flex-col gap-12">
        {styles.map((s) => (
          <StyleSection key={s.id} style={s.id} name={s.name} />
        ))}
      </div>
    </div>
  );
}

export default ToastLab;
