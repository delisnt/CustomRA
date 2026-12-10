import { ToastStyleKind } from "../types";

/**
 * Classi e testi che distinguono gli stili dei toast. Un solo componente
 * renderizza il contenuto: cambiare stile significa cambiare questa tabella,
 * non aggiungere un componente.
 *
 * Le misure dipendono da due variabili CSS impostate dal container:
 * `--toast-pad` (padding orizzontale) e `--toast-badge` (lato del badge).
 * I testi usano `em`, quindi seguono la dimensione font scelta dall'utente.
 */
export type AchievementTheme = {
  content: string;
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
      "flex items-center w-full h-full overflow-hidden rounded-[6px] bg-[var(--toast-bg)] text-[var(--toast-text)] shadow-[0_12px_28px_-14px_rgba(0,0,0,0.85)]",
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
    pointsClass: "text-[0.78em] font-semibold",
  },
  ps4: {
    content:
      "flex items-center w-full h-full overflow-hidden rounded-[3px] border-l-[3px] border-[#0072ce] bg-[linear-gradient(100deg,#132b45_0%,#0a1624_100%)] ring-1 ring-inset ring-white/10 shadow-[0_14px_32px_-14px_rgba(0,0,0,0.9)]",
    badgeWrapper: "flex items-center justify-center shrink-0 pl-[var(--toast-pad)]",
    badge:
      "w-[var(--toast-badge)] h-[var(--toast-badge)] rounded-[2px] object-cover ring-1 ring-white/20",
    body:
      "flex flex-col justify-center min-w-0 flex-1 pl-[0.65em] pr-[var(--toast-pad)] py-[0.3em]",
    label: "Trofeo sbloccato",
    labelClass:
      "text-[0.66em] font-medium text-[#7db7f0] leading-none mb-[0.35em]",
    titleClass:
      "text-[1em] font-medium text-white leading-tight truncate",
    metaClass: "flex items-center gap-[0.4em] mt-[0.3em] min-w-0",
    descriptionClass:
      "text-[0.76em] text-[#9db2c8] leading-none truncate min-w-0",
    pointsWrapperClass: "flex items-center shrink-0",
    pointsMode: "trophy",
    trophyPlacement: "badge",
    pointsClass: "",
  },
  ps5: {
    content:
      "flex items-center w-full h-full overflow-hidden rounded-[14px] bg-white border border-black/5 shadow-[0_12px_30px_-14px_rgba(15,23,42,0.4)]",
    badgeWrapper: "flex items-center justify-center shrink-0 pl-[var(--toast-pad)]",
    badge:
      "w-[var(--toast-badge)] h-[var(--toast-badge)] rounded-[10px] object-cover bg-[#f3f4f6] ring-1 ring-black/5",
    body:
      "flex flex-col justify-center min-w-0 flex-1 pl-[0.65em] pr-[var(--toast-pad)] py-[0.3em]",
    label: "Trofeo ottenuto",
    labelClass:
      "text-[0.66em] font-medium text-[#6b7280] leading-none mb-[0.3em]",
    titleClass:
      "text-[1em] font-semibold text-[#0f172a] leading-tight truncate",
    metaClass: "flex items-center gap-[0.4em] mt-[0.3em] min-w-0",
    descriptionClass:
      "text-[0.76em] text-[#6b7280] leading-none truncate min-w-0",
    pointsWrapperClass: "flex items-center shrink-0",
    pointsMode: "trophy",
    trophyPlacement: "badge",
    pointsClass: "",
  },
  xbox360: {
    content:
      "flex items-center w-full h-full overflow-hidden rounded-[4px] border-t-2 border-[#7cb342] bg-[linear-gradient(180deg,#1b1b1b_0%,#0d0d0d_100%)] shadow-[0_12px_28px_-12px_rgba(0,0,0,0.85)]",
    badgeWrapper: "flex items-center justify-center shrink-0 pl-[var(--toast-pad)]",
    badge:
      "w-[var(--toast-badge)] h-[var(--toast-badge)] rounded-[2px] object-cover ring-1 ring-white/10",
    body:
      "flex flex-col justify-center min-w-0 flex-1 pl-[0.65em] pr-[var(--toast-pad)] py-[0.3em]",
    label: "Obiettivo sbloccato",
    labelClass:
      "text-[0.66em] font-semibold text-white/80 leading-none mb-[0.25em]",
    titleClass:
      "text-[1em] font-semibold text-white leading-tight truncate",
    metaClass: "flex items-center gap-[0.4em] mt-[0.3em] min-w-0",
    descriptionClass:
      "text-[0.76em] text-white/55 leading-none truncate min-w-0 flex-1",
    pointsWrapperClass: "flex items-center shrink-0 tabular-nums",
    pointsMode: "gamerscore",
    trophyPlacement: "none",
    pointsClass: "text-[#9acd32] text-[0.78em] font-bold",
  },
};

const HARDCORE_BADGE =
  "text-[0.56em] uppercase tracking-[0.08em] bg-[#d32f2f] text-white rounded-[2px] px-[0.4em] py-[0.15em] font-bold leading-none";

export type GameStatusTheme = {
  content: string;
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
      "flex items-center w-full h-full overflow-hidden rounded-[6px] bg-[var(--toast-bg)] text-[var(--toast-text)] shadow-[0_12px_28px_-14px_rgba(0,0,0,0.85)]",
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
  ps4: {
    content:
      "flex items-center w-full h-full overflow-hidden rounded-[3px] border-l-[3px] border-[#0072ce] bg-[linear-gradient(100deg,#132b45_0%,#0a1624_100%)] ring-1 ring-inset ring-white/10 shadow-[0_14px_32px_-14px_rgba(0,0,0,0.9)]",
    badgeWrapper: "flex items-center justify-center shrink-0 pl-[var(--toast-pad)]",
    badge:
      "w-[var(--toast-badge)] h-[var(--toast-badge)] rounded-[2px] object-cover ring-1 ring-white/20",
    body:
      "flex flex-col justify-center min-w-0 flex-1 pl-[0.65em] pr-[var(--toast-pad)] py-[0.3em]",
    label: (completed) => (completed ? "Gioco completato" : "Progresso gioco"),
    labelClass:
      "text-[0.66em] font-medium text-[#7db7f0] leading-none",
    hardcoreClass: HARDCORE_BADGE,
    titleClass:
      "text-[1em] font-medium text-white leading-tight truncate",
    subtitleClass: "text-[0.76em] text-[#9db2c8] leading-none truncate",
    title: (gameTitle) => gameTitle,
    subtitle: (unlocked, total, completed) =>
      completed ? "Tutti gli obiettivi sbloccati" : `${unlocked}/${total} trofei`,
  },
  ps5: {
    content:
      "flex items-center w-full h-full overflow-hidden rounded-[14px] bg-white border border-black/5 shadow-[0_12px_30px_-14px_rgba(15,23,42,0.4)]",
    badgeWrapper: "flex items-center justify-center shrink-0 pl-[var(--toast-pad)]",
    badge:
      "w-[var(--toast-badge)] h-[var(--toast-badge)] rounded-[10px] object-cover bg-[#f3f4f6] ring-1 ring-black/5",
    body:
      "flex flex-col justify-center min-w-0 flex-1 pl-[0.65em] pr-[var(--toast-pad)] py-[0.3em]",
    label: (completed) => (completed ? "Gioco completato" : "Progresso gioco"),
    labelClass:
      "text-[0.66em] font-medium text-[#6b7280] leading-none",
    hardcoreClass: HARDCORE_BADGE,
    titleClass:
      "text-[1em] font-semibold text-[#0f172a] leading-tight truncate",
    subtitleClass: "text-[0.76em] text-[#6b7280] leading-none truncate",
    title: (gameTitle) => gameTitle,
    subtitle: (unlocked, total, completed) =>
      completed ? "Tutti gli obiettivi sbloccati" : `${unlocked}/${total} trofei`,
  },
  xbox360: {
    content:
      "flex items-center w-full h-full overflow-hidden rounded-[4px] border-t-2 border-[#7cb342] bg-[linear-gradient(180deg,#1b1b1b_0%,#0d0d0d_100%)] shadow-[0_12px_28px_-12px_rgba(0,0,0,0.85)]",
    badgeWrapper: "flex items-center justify-center shrink-0 pl-[var(--toast-pad)]",
    badge:
      "w-[var(--toast-badge)] h-[var(--toast-badge)] rounded-[2px] object-cover ring-1 ring-white/10",
    body:
      "flex flex-col justify-center min-w-0 flex-1 pl-[0.65em] pr-[var(--toast-pad)] py-[0.3em]",
    label: (completed) => (completed ? "Completato" : "Progresso"),
    labelClass:
      "text-[0.66em] font-semibold text-white/80 leading-none",
    hardcoreClass: HARDCORE_BADGE,
    titleClass:
      "text-[1em] font-semibold text-white leading-tight truncate",
    subtitleClass: "text-[0.76em] text-white/55 leading-none truncate",
    title: (gameTitle) => gameTitle,
    subtitle: (unlocked, total, completed) =>
      completed
        ? "Tutti gli obiettivi sbloccati"
        : `${unlocked}/${total} obiettivi`,
  },
};
