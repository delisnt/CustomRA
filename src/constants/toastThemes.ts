import { ToastSettings, ToastStyleKind } from "../types";

/**
 * Classi e testi che distinguono gli stili dei toast. Un solo componente
 * renderizza il contenuto: cambiare stile significa cambiare questa tabella,
 * non aggiungere un componente.
 *
 * Le misure dipendono da due variabili CSS impostate dal container:
 * `--toast-pad` (padding orizzontale) e `--toast-badge` (lato del badge).
 * I colori sono anch'essi variabili CSS (`--toast-bg`, `--toast-text`,
 * `--toast-accent`) impostate dal container a partire dalle impostazioni, così
 * ogni stile è personalizzabile. I testi usano `em`, quindi seguono la
 * dimensione font scelta dall'utente.
 */
export type ToastThemeColors = Pick<
  ToastSettings,
  "backgroundColor" | "textColor" | "accentColor"
>;

/** Colori con cui parte ogni stile: quelli del suo look originale. */
export const TOAST_STYLE_COLORS: Record<ToastStyleKind, ToastThemeColors> = {
  classic: {
    backgroundColor: "#000000",
    textColor: "#ffffff",
    accentColor: "#ffffff",
  },
  ra: {
    backgroundColor: "#232323",
    textColor: "#2c97fa",
    accentColor: "#cc9900",
  },
  ps4: {
    backgroundColor: "#0a1624",
    textColor: "#ffffff",
    accentColor: "#2f8ad6",
  },
  ps5: {
    backgroundColor: "#ffffff",
    textColor: "#0f172a",
    accentColor: "#6b7280",
  },
  xbox360: {
    backgroundColor: "#0d0d0d",
    textColor: "#ffffff",
    accentColor: "#7cb342",
  },
};

/**
 * Risolve i colori da usare, con fallback ai default dello stile: copre le
 * impostazioni salvate prima dell'introduzione di `accentColor`.
 */
export function resolveToastColors(
  settings: Pick<
    ToastSettings,
    "style" | "backgroundColor" | "textColor" | "accentColor"
  >,
): ToastThemeColors {
  const fallback =
    TOAST_STYLE_COLORS[settings.style] ?? TOAST_STYLE_COLORS.classic;
  return {
    backgroundColor: settings.backgroundColor || fallback.backgroundColor,
    textColor: settings.textColor || fallback.textColor,
    accentColor: settings.accentColor || fallback.accentColor,
  };
}

export type AchievementTheme = {
  content: string;
  /** Sfondo CSS dello stile: tinta unita o sfumatura derivata da --toast-bg. */
  background: string;
  badgeWrapper: string;
  badge: string;
  body: string;
  label: string | null;
  labelClass: string;
  titleClass: string;
  metaClass: string;
  descriptionClass: string;
  trophyPlacement: "badge" | "meta" | "none";
  pointsWrapperClass: string;
  pointsMode: "trophy" | "trophy+points" | "gamerscore";
  pointsClass: string;
};

export const ACHIEVEMENT_THEMES: Record<ToastStyleKind, AchievementTheme> = {
  classic: {
    content:
      "flex items-center w-full h-full overflow-hidden rounded-[6px] text-[var(--toast-text)] shadow-[0_12px_28px_-14px_rgba(0,0,0,0.85)]",
    background: "var(--toast-bg)",
    badgeWrapper: "flex items-center justify-center shrink-0 pl-[var(--toast-pad)]",
    badge:
      "w-[var(--toast-badge)] h-[var(--toast-badge)] rounded-[4px] object-cover ring-1 ring-white/15",
    body:
      "flex flex-col justify-center min-w-0 flex-1 px-[var(--toast-pad)] py-[0.3em]",
    label: null,
    labelClass: "",
    titleClass: "text-[1em] font-semibold leading-tight truncate",
    metaClass: "flex items-center gap-[0.4em] mt-[0.25em] min-w-0",
    descriptionClass:
      "text-[0.76em] opacity-70 leading-none truncate min-w-0 flex-1",
    pointsWrapperClass: "flex items-center gap-[0.3em] shrink-0 tabular-nums",
    pointsMode: "trophy+points",
    trophyPlacement: "meta",
    pointsClass: "text-[var(--toast-accent)] text-[0.78em] font-semibold",
  },
  ra: {
    content:
      "flex items-center w-full h-full overflow-hidden rounded-[3px] border border-[var(--toast-accent)] text-[var(--toast-text)] shadow-[0_12px_28px_-14px_rgba(0,0,0,0.9)]",
    background: "var(--toast-bg)",
    badgeWrapper:
      "flex items-center justify-center shrink-0 pl-[var(--toast-pad)]",
    badge:
      "w-[var(--toast-badge)] h-[var(--toast-badge)] rounded-[2px] border-2 border-[var(--toast-accent)] object-cover",
    body:
      "flex flex-col justify-center min-w-0 flex-1 pl-[0.65em] pr-[var(--toast-pad)] py-[0.3em]",
    label: "Achievement sbloccato",
    labelClass:
      "text-[0.66em] text-[var(--toast-accent)] leading-none mb-[0.3em]",
    titleClass: "text-[1em] leading-tight truncate",
    metaClass: "flex items-center gap-[0.4em] mt-[0.3em] min-w-0",
    descriptionClass:
      "text-[0.76em] opacity-70 leading-none truncate min-w-0 flex-1",
    pointsWrapperClass:
      "flex items-center gap-[0.3em] shrink-0 tabular-nums",
    pointsMode: "trophy+points",
    trophyPlacement: "meta",
    pointsClass: "text-[var(--toast-accent)] text-[0.78em] font-bold",
  },
  ps4: {
    content:
      "flex items-center w-full h-full overflow-hidden rounded-[3px] border-l-[3px] border-[var(--toast-accent)] text-[var(--toast-text)] ring-1 ring-inset ring-white/10 shadow-[0_14px_32px_-14px_rgba(0,0,0,0.9)]",
    background:
      "linear-gradient(100deg, color-mix(in srgb, var(--toast-bg), white 12%) 0%, var(--toast-bg) 100%)",
    badgeWrapper: "flex items-center justify-center shrink-0 pl-[var(--toast-pad)]",
    badge:
      "w-[var(--toast-badge)] h-[var(--toast-badge)] rounded-[2px] object-cover ring-1 ring-white/20",
    body:
      "flex flex-col justify-center min-w-0 flex-1 pl-[0.65em] pr-[var(--toast-pad)] py-[0.3em]",
    label: "Trofeo sbloccato",
    labelClass:
      "text-[0.66em] font-medium text-[var(--toast-accent)] leading-none mb-[0.35em]",
    titleClass: "text-[1em] font-medium leading-tight truncate",
    metaClass: "flex items-center gap-[0.4em] mt-[0.3em] min-w-0",
    descriptionClass:
      "text-[0.76em] opacity-60 leading-none truncate min-w-0",
    pointsWrapperClass: "flex items-center shrink-0",
    pointsMode: "trophy",
    trophyPlacement: "badge",
    pointsClass: "",
  },
  ps5: {
    content:
      "flex items-center w-full h-full overflow-hidden rounded-[14px] border border-black/5 text-[var(--toast-text)] shadow-[0_12px_30px_-14px_rgba(15,23,42,0.4)]",
    background: "var(--toast-bg)",
    badgeWrapper: "flex items-center justify-center shrink-0 pl-[var(--toast-pad)]",
    badge:
      "w-[var(--toast-badge)] h-[var(--toast-badge)] rounded-[10px] object-cover bg-[#f3f4f6] ring-1 ring-black/5",
    body:
      "flex flex-col justify-center min-w-0 flex-1 pl-[0.65em] pr-[var(--toast-pad)] py-[0.3em]",
    label: "Trofeo ottenuto",
    labelClass:
      "text-[0.66em] font-medium text-[var(--toast-accent)] leading-none mb-[0.3em]",
    titleClass: "text-[1em] font-semibold leading-tight truncate",
    metaClass: "flex items-center gap-[0.4em] mt-[0.3em] min-w-0",
    descriptionClass:
      "text-[0.76em] opacity-60 leading-none truncate min-w-0",
    pointsWrapperClass: "flex items-center shrink-0",
    pointsMode: "trophy",
    trophyPlacement: "badge",
    pointsClass: "",
  },
  xbox360: {
    content:
      "flex items-center w-full h-full overflow-hidden rounded-[4px] border-t-2 border-[var(--toast-accent)] text-[var(--toast-text)] shadow-[0_12px_28px_-12px_rgba(0,0,0,0.85)]",
    background:
      "linear-gradient(180deg, color-mix(in srgb, var(--toast-bg), white 10%) 0%, var(--toast-bg) 100%)",
    badgeWrapper: "flex items-center justify-center shrink-0 pl-[var(--toast-pad)]",
    badge:
      "w-[var(--toast-badge)] h-[var(--toast-badge)] rounded-[2px] object-cover ring-1 ring-white/10",
    body:
      "flex flex-col justify-center min-w-0 flex-1 pl-[0.65em] pr-[var(--toast-pad)] py-[0.3em]",
    label: "Obiettivo sbloccato",
    labelClass:
      "text-[0.66em] font-semibold opacity-80 leading-none mb-[0.25em]",
    titleClass: "text-[1em] font-semibold leading-tight truncate",
    metaClass: "flex items-center gap-[0.4em] mt-[0.3em] min-w-0",
    descriptionClass:
      "text-[0.76em] opacity-60 leading-none truncate min-w-0 flex-1",
    pointsWrapperClass: "flex items-center shrink-0 tabular-nums",
    pointsMode: "gamerscore",
    trophyPlacement: "none",
    pointsClass: "text-[var(--toast-accent)] text-[0.78em] font-bold",
  },
};

const HARDCORE_BADGE =
  "text-[0.56em] uppercase tracking-[0.08em] bg-[#d32f2f] text-white rounded-[2px] px-[0.4em] py-[0.15em] font-bold leading-none";

const RA_HARDCORE_BADGE =
  "text-[0.56em] uppercase tracking-[0.08em] border border-[var(--toast-accent)] text-[var(--toast-accent)] rounded-[2px] px-[0.4em] py-[0.15em] font-bold leading-none";

export type GameStatusTheme = {
  content: string;
  /** Sfondo CSS dello stile: tinta unita o sfumatura derivata da --toast-bg. */
  background: string;
  badgeWrapper: string;
  badge: string;
  body: string;
  label: (completed: boolean) => string | null;
  labelClass: string;
  hardcoreClass: string;
  titleClass: string;
  subtitleClass: string;
  title: (gameTitle: string, completed: boolean) => string;
  subtitle: (unlocked: number, total: number, completed: boolean) => string;
};

export const GAME_STATUS_THEMES: Record<ToastStyleKind, GameStatusTheme> = {
  classic: {
    content:
      "flex items-center w-full h-full overflow-hidden rounded-[6px] text-[var(--toast-text)] shadow-[0_12px_28px_-14px_rgba(0,0,0,0.85)]",
    background: "var(--toast-bg)",
    badgeWrapper: "flex items-center justify-center shrink-0 pl-[var(--toast-pad)]",
    badge:
      "w-[var(--toast-badge)] h-[var(--toast-badge)] rounded-[4px] object-cover ring-1 ring-white/15",
    body:
      "flex flex-col justify-center min-w-0 flex-1 px-[var(--toast-pad)] py-[0.3em]",
    label: () => null,
    labelClass: "",
    hardcoreClass: HARDCORE_BADGE,
    titleClass: "text-[1em] font-semibold leading-tight truncate",
    subtitleClass: "text-[0.76em] opacity-70 leading-none truncate",
    title: (gameTitle, completed) =>
      completed ? `${gameTitle} completato!` : gameTitle,
    subtitle: (unlocked, total, completed) =>
      completed
        ? `Tutti gli obiettivi sbloccati (${unlocked}/${total})`
        : `${unlocked}/${total} obiettivi sbloccati`,
  },
  ra: {
    content:
      "flex items-center w-full h-full overflow-hidden rounded-[3px] border border-[var(--toast-accent)] text-[var(--toast-text)] shadow-[0_12px_28px_-14px_rgba(0,0,0,0.9)]",
    background: "var(--toast-bg)",
    badgeWrapper:
      "flex items-center justify-center shrink-0 pl-[var(--toast-pad)]",
    badge:
      "w-[var(--toast-badge)] h-[var(--toast-badge)] rounded-[2px] border-2 border-[var(--toast-accent)] object-cover",
    body:
      "flex flex-col justify-center min-w-0 flex-1 pl-[0.65em] pr-[var(--toast-pad)] py-[0.3em]",
    label: (completed) => (completed ? "Gioco completato" : "Progresso gioco"),
    labelClass: "text-[0.66em] text-[var(--toast-accent)] leading-none",
    hardcoreClass: RA_HARDCORE_BADGE,
    titleClass: "text-[1em] leading-tight truncate",
    subtitleClass: "text-[0.76em] opacity-70 leading-none truncate",
    title: (gameTitle) => gameTitle,
    subtitle: (unlocked, total, completed) =>
      completed
        ? "Tutti gli obiettivi sbloccati"
        : `${unlocked}/${total} obiettivi`,
  },
  ps4: {
    content:
      "flex items-center w-full h-full overflow-hidden rounded-[3px] border-l-[3px] border-[var(--toast-accent)] text-[var(--toast-text)] ring-1 ring-inset ring-white/10 shadow-[0_14px_32px_-14px_rgba(0,0,0,0.9)]",
    background:
      "linear-gradient(100deg, color-mix(in srgb, var(--toast-bg), white 12%) 0%, var(--toast-bg) 100%)",
    badgeWrapper: "flex items-center justify-center shrink-0 pl-[var(--toast-pad)]",
    badge:
      "w-[var(--toast-badge)] h-[var(--toast-badge)] rounded-[2px] object-cover ring-1 ring-white/20",
    body:
      "flex flex-col justify-center min-w-0 flex-1 pl-[0.65em] pr-[var(--toast-pad)] py-[0.3em]",
    label: (completed) => (completed ? "Gioco completato" : "Progresso gioco"),
    labelClass: "text-[0.66em] font-medium text-[var(--toast-accent)] leading-none",
    hardcoreClass: HARDCORE_BADGE,
    titleClass: "text-[1em] font-medium leading-tight truncate",
    subtitleClass: "text-[0.76em] opacity-60 leading-none truncate",
    title: (gameTitle) => gameTitle,
    subtitle: (unlocked, total, completed) =>
      completed ? "Tutti gli obiettivi sbloccati" : `${unlocked}/${total} trofei`,
  },
  ps5: {
    content:
      "flex items-center w-full h-full overflow-hidden rounded-[14px] border border-black/5 text-[var(--toast-text)] shadow-[0_12px_30px_-14px_rgba(15,23,42,0.4)]",
    background: "var(--toast-bg)",
    badgeWrapper: "flex items-center justify-center shrink-0 pl-[var(--toast-pad)]",
    badge:
      "w-[var(--toast-badge)] h-[var(--toast-badge)] rounded-[10px] object-cover bg-[#f3f4f6] ring-1 ring-black/5",
    body:
      "flex flex-col justify-center min-w-0 flex-1 pl-[0.65em] pr-[var(--toast-pad)] py-[0.3em]",
    label: (completed) => (completed ? "Gioco completato" : "Progresso gioco"),
    labelClass: "text-[0.66em] font-medium text-[var(--toast-accent)] leading-none",
    hardcoreClass: HARDCORE_BADGE,
    titleClass: "text-[1em] font-semibold leading-tight truncate",
    subtitleClass: "text-[0.76em] opacity-60 leading-none truncate",
    title: (gameTitle) => gameTitle,
    subtitle: (unlocked, total, completed) =>
      completed ? "Tutti gli obiettivi sbloccati" : `${unlocked}/${total} trofei`,
  },
  xbox360: {
    content:
      "flex items-center w-full h-full overflow-hidden rounded-[4px] border-t-2 border-[var(--toast-accent)] text-[var(--toast-text)] shadow-[0_12px_28px_-12px_rgba(0,0,0,0.85)]",
    background:
      "linear-gradient(180deg, color-mix(in srgb, var(--toast-bg), white 10%) 0%, var(--toast-bg) 100%)",
    badgeWrapper: "flex items-center justify-center shrink-0 pl-[var(--toast-pad)]",
    badge:
      "w-[var(--toast-badge)] h-[var(--toast-badge)] rounded-[2px] object-cover ring-1 ring-white/10",
    body:
      "flex flex-col justify-center min-w-0 flex-1 pl-[0.65em] pr-[var(--toast-pad)] py-[0.3em]",
    label: (completed) => (completed ? "Completato" : "Progresso"),
    labelClass: "text-[0.66em] font-semibold opacity-80 leading-none",
    hardcoreClass: HARDCORE_BADGE,
    titleClass: "text-[1em] font-semibold leading-tight truncate",
    subtitleClass: "text-[0.76em] opacity-60 leading-none truncate",
    title: (gameTitle) => gameTitle,
    subtitle: (unlocked, total, completed) =>
      completed
        ? "Tutti gli obiettivi sbloccati"
        : `${unlocked}/${total} obiettivi`,
  },
};
