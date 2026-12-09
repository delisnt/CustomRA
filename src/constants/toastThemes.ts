import { ToastStyleKind } from "../types";

/**
 * Classi e testi che distinguono gli stili dei toast. Un solo componente
 * renderizza il contenuto: cambiare stile significa cambiare questa tabella,
 * non aggiungere un componente.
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
  pointsFirst: boolean;
  pointsWrapperClass: string;
  pointsMode: "trophy" | "trophy+points" | "gamerscore";
  pointsClass: string;
  trophy: { width: number; height: number };
};

export const ACHIEVEMENT_THEMES: Record<ToastStyleKind, AchievementTheme> = {
  classic: {
    content: "flex items-center gap-3 w-full h-full",
    badgeWrapper: "flex items-center justify-center px-4",
    badge: "w-12 h-12",
    body: "flex flex-col justify-center",
    label: null,
    labelClass: "",
    titleClass: "text-[1em]",
    metaClass: "flex flex-col",
    descriptionClass: "text-[0.85em] truncate",
    pointsFirst: false,
    pointsWrapperClass: "flex items-center gap-1",
    pointsMode: "trophy+points",
    pointsClass: "",
    trophy: { width: 15, height: 10 },
  },
  ps4: {
    content:
      "flex items-center bg-[#0c1826] border-l-4 border-[#0072ce] shadow-lg overflow-hidden w-full h-full",
    badgeWrapper: "flex items-center justify-center px-3",
    badge: "w-11 h-11 rounded-sm",
    body: "flex flex-col justify-center py-2 pr-4 min-w-0",
    label: "Trofeo sbloccato",
    labelClass:
      "text-[10px] uppercase tracking-wider text-[#0072ce] font-semibold",
    titleClass: "text-white text-sm font-medium truncate",
    metaClass: "flex items-center gap-1 mt-0.5",
    descriptionClass: "text-[11px] text-slate-300 truncate",
    pointsFirst: true,
    pointsWrapperClass: "",
    pointsMode: "trophy",
    pointsClass: "",
    trophy: { width: 18, height: 12 },
  },
  ps5: {
    content:
      "flex items-center bg-white rounded-xl shadow-xl overflow-hidden w-full h-full border border-slate-200",
    badgeWrapper: "flex items-center justify-center p-3",
    badge: "w-12 h-12 rounded-lg bg-slate-100",
    body: "flex flex-col justify-center py-2 pr-4 min-w-0",
    label: "Trofeo ottenuto",
    labelClass:
      "text-[10px] uppercase tracking-wide text-slate-500 font-semibold",
    titleClass: "text-slate-900 text-sm font-bold truncate",
    metaClass: "flex items-center gap-1 mt-0.5",
    descriptionClass: "text-[11px] text-slate-500 truncate",
    pointsFirst: true,
    pointsWrapperClass: "",
    pointsMode: "trophy",
    pointsClass: "",
    trophy: { width: 18, height: 12 },
  },
  xbox360: {
    content:
      "flex items-center bg-black shadow-lg overflow-hidden w-full h-full border-t-2 border-[#6ba539]",
    badgeWrapper: "flex items-center justify-center px-3",
    badge: "w-11 h-11",
    body: "flex flex-col justify-center py-2 pr-4 min-w-0",
    label: "Obiettivo sbloccato",
    labelClass:
      "text-[10px] uppercase tracking-wider text-[#6ba539] font-bold",
    titleClass: "text-white text-sm font-medium truncate",
    metaClass: "flex items-center gap-1 mt-0.5",
    descriptionClass: "text-[11px] text-slate-400 truncate",
    pointsFirst: true,
    pointsWrapperClass: "",
    pointsMode: "gamerscore",
    pointsClass: "text-[#6ba539] text-xs font-bold",
    trophy: { width: 18, height: 12 },
  },
};

const HARDCORE_BADGE =
  "text-[10px] uppercase tracking-wide bg-red-700 text-white rounded px-1 py-0.5 font-bold";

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
    content: "flex items-center gap-3 w-full h-full",
    badgeWrapper: "flex items-center justify-center",
    badge: "w-10 h-10 rounded",
    body: "flex flex-col justify-center",
    label: () => null,
    labelClass: "",
    hardcoreClass: HARDCORE_BADGE,
    titleClass: "text-[1em]",
    subtitleClass: "text-[0.85em] truncate",
    title: (gameTitle, completed) =>
      completed ? `${gameTitle} completato!` : gameTitle,
    subtitle: (unlocked, total, completed) =>
      completed
        ? `Tutti gli obiettivi sbloccati (${unlocked}/${total})`
        : `${unlocked}/${total} obiettivi sbloccati`,
  },
  ps4: {
    content:
      "flex items-center bg-[#0c1826] border-l-4 border-[#0072ce] shadow-lg overflow-hidden w-full h-full",
    badgeWrapper: "flex items-center justify-center px-3",
    badge: "w-11 h-11 rounded-sm",
    body: "flex flex-col justify-center py-2 pr-4 min-w-0",
    label: (completed) => (completed ? "Gioco completato" : "Progresso gioco"),
    labelClass:
      "text-[10px] uppercase tracking-wider text-[#0072ce] font-semibold",
    hardcoreClass: HARDCORE_BADGE,
    titleClass: "text-white text-sm font-medium truncate",
    subtitleClass: "text-[11px] text-slate-300",
    title: (gameTitle) => gameTitle,
    subtitle: (unlocked, total, completed) =>
      completed ? "Tutti gli obiettivi sbloccati" : `${unlocked}/${total} trofei`,
  },
  ps5: {
    content:
      "flex items-center bg-white rounded-xl shadow-xl overflow-hidden w-full h-full border border-slate-200",
    badgeWrapper: "flex items-center justify-center p-3",
    badge: "w-12 h-12 rounded-lg bg-slate-100",
    body: "flex flex-col justify-center py-2 pr-4 min-w-0",
    label: (completed) => (completed ? "Gioco completato" : "Progresso gioco"),
    labelClass:
      "text-[10px] uppercase tracking-wide text-slate-500 font-semibold",
    hardcoreClass: HARDCORE_BADGE,
    titleClass: "text-slate-900 text-sm font-bold truncate",
    subtitleClass: "text-[11px] text-slate-500",
    title: (gameTitle) => gameTitle,
    subtitle: (unlocked, total, completed) =>
      completed ? "Tutti gli obiettivi sbloccati" : `${unlocked}/${total} trofei`,
  },
  xbox360: {
    content:
      "flex items-center bg-black shadow-lg overflow-hidden w-full h-full border-t-2 border-[#6ba539]",
    badgeWrapper: "flex items-center justify-center px-3",
    badge: "w-11 h-11",
    body: "flex flex-col justify-center py-2 pr-4 min-w-0",
    label: (completed) => (completed ? "Completato" : "Progresso"),
    labelClass:
      "text-[10px] uppercase tracking-wider text-[#6ba539] font-bold",
    hardcoreClass: HARDCORE_BADGE,
    titleClass: "text-white text-sm font-medium truncate",
    subtitleClass: "text-[11px] text-slate-400",
    title: (gameTitle) => gameTitle,
    subtitle: (unlocked, total, completed) =>
      completed
        ? "Tutti gli obiettivi sbloccati"
        : `${unlocked}/${total} obiettivi`,
  },
};
