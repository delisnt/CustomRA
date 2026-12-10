import AchievementToast from "../components/AchievementToast/AchievementToast";
import GameStatusToast from "../components/GameStatusToast/GameStatusToast";
import {
  DEFAULT_TOAST_SETTINGS,
  ToastSettings,
  ToastStyleKind,
} from "../types";
import cheevoBadge from "../assets/cheevo.png";

/**
 * Banco di prova visivo per i toast, disponibile solo in sviluppo su
 * `/toast-lab`. Serve a confrontare gli stili e a controllare gli screenshot
 * senza avviare l'emulatore.
 */

const STYLES: { id: ToastStyleKind; name: string }[] = [
  { id: "classic", name: "Classico" },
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
  return { ...DEFAULT_TOAST_SETTINGS, style, fontSize, width, height };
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
      <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-400">
        {name}
      </h2>
      <div className="flex flex-col gap-5">
        {SIZES.map((size) => (
          <div key={size.name} className="flex flex-col gap-1.5">
            <span className="text-[11px] text-slate-500">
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
    <div
      className="min-h-screen p-10 text-white"
      style={{
        background:
          "radial-gradient(1200px 600px at 20% 0%, #24405c 0%, #121a24 45%, #0b0f14 100%)",
      }}
    >
      <header className="mb-10">
        <h1 className="text-lg font-semibold">Banco di prova dei toast</h1>
        <p className="text-sm text-slate-400">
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
