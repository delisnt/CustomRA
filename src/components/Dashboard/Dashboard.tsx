import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { achievements } from "../../mocks";
import {
  Achievement,
  Completion,
  GameStatus,
  UserStats,
  WatcherStatus,
} from "../../types";
import { checkTrophy } from "../../utils/utils";
import Sidebar from "../Sidebar/Sidebar";
import SettingsPage from "../../pages/SettingsPage";
import cheevoBadge from "../../assets/cheevo.png";

type CredentialsInfo = {
  username: string | null;
  has_api_key: boolean;
};

const STATUS_DOT: Record<WatcherStatus["kind"], string> = {
  watching: "bg-bar",
  waiting: "bg-gold",
  error: "bg-danger",
};

const STATUS_LABEL: Record<WatcherStatus["kind"], string> = {
  watching: "attivo",
  waiting: "in attesa",
  error: "errore",
};

const HISTORY_LIMIT = 20;
const NUMBER_FORMAT = new Intl.NumberFormat("it-IT");
const COMPLETION_DATE_FORMAT = new Intl.DateTimeFormat("it-IT", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});
const UPDATED_AT_FORMAT = new Intl.DateTimeFormat("it-IT", {
  hour: "2-digit",
  minute: "2-digit",
});

function formatUpdatedAt(epoch: number) {
  if (!epoch) return "";
  return UPDATED_AT_FORMAT.format(new Date(epoch * 1000));
}

function StatCell({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-col gap-0.5 bg-ink-950 px-3 py-2.5">
      <dt className="text-[11px] text-fg-muted">{label}</dt>
      <dd className="font-mono text-lg leading-none tabular-nums">{value}</dd>
      {hint && (
        <dd className="font-mono text-[10px] text-fg-faint">{hint}</dd>
      )}
    </div>
  );
}

function formatCompletionDate(value: string) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : COMPLETION_DATE_FORMAT.format(date);
}

function CompletionRow({ completion }: { completion: Completion }) {
  const date = formatCompletionDate(completion.awarded_at);

  return (
    <div className="flex items-center gap-3 border-t border-ink-700/70 py-2.5 first:border-t-0 first:pt-0">
      {completion.icon ? (
        <img
          src={completion.icon}
          alt=""
          className="h-10 w-10 shrink-0 rounded border-2 border-gold/60 object-cover"
        />
      ) : (
        <div className="h-10 w-10 shrink-0 rounded border-2 border-gold/60 bg-ink-950" />
      )}

      <div className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">
          {completion.title}
        </span>
        {completion.console_name && (
          <span className="block truncate text-[10px] text-fg-faint">
            {completion.console_name}
          </span>
        )}
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className="rounded border border-gold/60 bg-gold/10 px-1.5 py-0.5 text-[10px] font-medium text-gold">
          100%
        </span>
        {date && (
          <span className="font-mono text-[10px] text-fg-faint">{date}</span>
        )}
      </div>
    </div>
  );
}

function SectionRule({ title, meta }: { title: string; meta?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-accent/80 pb-1">
      <h2 className="font-display text-sm font-normal text-accent">{title}</h2>
      {meta && <span className="meta">{meta}</span>}
    </div>
  );
}

function GamePanel({ game }: { game: GameStatus | null }) {
  const percent =
    game && game.total > 0
      ? Math.min(100, Math.round((game.unlocked / game.total) * 100))
      : 0;

  return (
    <section className="panel p-5">
      <div className="flex items-start gap-4">
        {game?.game_icon ? (
          <img
            src={game.game_icon}
            alt={game.game_title}
            className="h-16 w-16 shrink-0 rounded border-2 border-ink-600 object-cover"
          />
        ) : (
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded border-2 border-ink-600 bg-ink-950">
            <img
              src={cheevoBadge}
              alt=""
              className="h-9 w-9 opacity-40 grayscale"
            />
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="min-w-0 truncate font-display text-[22px] font-normal leading-tight text-accent">
              {game ? game.game_title : "Nessun gioco rilevato"}
            </h2>
            {game?.hardcore && (
              <span className="shrink-0 rounded border border-gold/60 bg-gold/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-gold">
                Hardcore
              </span>
            )}
          </div>

          {game && game.total > 0 ? (
            <>
              <p className="mt-3 text-sm text-fg-muted">
                <span className="font-mono text-base text-fg">
                  {game.unlocked}/{game.total}
                </span>{" "}
                obiettivi sbloccati
              </p>
              <div
                className="mt-2 h-1.5 w-full overflow-hidden rounded-full border border-ink-600 bg-ink-950"
                role="progressbar"
                aria-label="Obiettivi sbloccati"
                aria-valuenow={game.unlocked}
                aria-valuemin={0}
                aria-valuemax={game.total}
              >
                <div
                  className={`h-full transition-[width] duration-500 ${
                    game.hardcore ? "bg-gold" : "bg-bar"
                  }`}
                  style={{ width: `${percent}%` }}
                />
              </div>
            </>
          ) : (
            !game && (
              <p className="mt-2 text-sm text-fg-muted">
                Avvia un emulatore configurato: lo stato compare qui da solo.
              </p>
            )
          )}
        </div>
      </div>
    </section>
  );
}

function HistoryRow({ achievement }: { achievement: Achievement }) {
  return (
    <div className="flex items-center gap-3 border-t border-ink-700/70 py-2.5 first:border-t-0">
      {achievement.badge ? (
        <img
          src={achievement.badge}
          alt=""
          className="h-10 w-10 shrink-0 rounded border-2 border-ink-600 object-cover"
        />
      ) : (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded border-2 border-ink-600 bg-ink-950">
          <img src={cheevoBadge} alt="" className="h-6 w-6 opacity-50" />
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium">
          {achievement.title}
        </span>
        <span className="truncate text-xs text-fg-muted">
          {achievement.description}
        </span>
        {achievement.game_title && (
          <span className="truncate text-[10px] text-fg-faint">
            {achievement.game_title}
          </span>
        )}
      </div>
      <span className="flex shrink-0 items-center gap-1.5">
        <img src={checkTrophy(achievement.points)} alt="" className="h-4 w-4" />
        <span className="font-mono text-xs text-gold">
          {achievement.points}
        </span>
      </span>
    </div>
  );
}

function Dashboard() {
  const [activeSection, setActiveSection] = useState<string>("dashboard");
  const [game, setGame] = useState<GameStatus | null>(null);
  const [history, setHistory] = useState<Achievement[]>([]);
  const [hasApiKey, setHasApiKey] = useState<boolean | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [watchStatuses, setWatchStatuses] = useState<
    Record<string, WatcherStatus>
  >({});

  useEffect(() => {
    const unlistenGame = listen<GameStatus>("game-loaded", (event) => {
      setGame(event.payload);
    });
    // Il progresso cambia durante la sessione (uno sblocco alla volta) e non
    // deve produrre un toast: lo ascolta solo la Dashboard.
    const unlistenProgress = listen<GameStatus>(
      "game-progress-updated",
      (event) => setGame(event.payload),
    );
    // A emulatore chiuso la Dashboard torna allo stato vuoto.
    const unlistenUnloaded = listen("game-unloaded", () => setGame(null));

    return () => {
      unlistenGame.then((f) => f());
      unlistenProgress.then((f) => f());
      unlistenUnloaded.then((f) => f());
    };
  }, []);

  useEffect(() => {
    const unlistenPromise = listen<WatcherStatus>(
      "watcher-status",
      (event) => {
        setWatchStatuses((prev) => ({
          ...prev,
          [event.payload.id]: event.payload,
        }));
      },
    );

    const resetPromise = listen("watcher-status-reset", () => {
      setWatchStatuses({});
    });

    // Gli eventi emessi all'avvio possono arrivare prima di questo listener:
    // chiediamo al backend l'ultimo stato noto e poi continuiamo ad ascoltare.
    invoke<WatcherStatus[]>("get_watcher_statuses")
      .then((list) =>
        setWatchStatuses(
          Object.fromEntries(list.map((status) => [status.id, status])),
        ),
      )
      .catch((err) =>
        console.error("Lettura stato watcher fallita:", err),
      );

    return () => {
      unlistenPromise.then((f) => f());
      resetPromise.then((f) => f());
    };
  }, []);

  // Storico degli achievement: vive nel backend, così è condiviso tra le
  // finestre e sopravvive all'apertura della dashboard.
  useEffect(() => {
    invoke<Achievement[]>("get_achievement_history")
      .then(setHistory)
      .catch((err) =>
        console.error("Lettura storico achievement fallita:", err),
      );

    const unlistenPromise = listen<Achievement>(
      "achievement-sent",
      (event) => {
        setHistory((prev) => [event.payload, ...prev].slice(0, HISTORY_LIMIT));
      },
    );
    return () => {
      unlistenPromise.then((f) => f());
    };
  }, []);

  // Rilegge lo stato delle credenziali ogni volta che si torna alla dashboard,
  // così dopo un salvataggio in Impostazioni il banner si aggiorna.
  useEffect(() => {
    if (activeSection !== "dashboard") return;
    invoke<CredentialsInfo>("get_credentials")
      .then((info) => setHasApiKey(info.has_api_key))
      .catch((err) => console.error("Lettura credenziali fallita:", err));
  }, [activeSection]);

  // Le statistiche vivono nel backend (cache di due minuti). Le richiediamo
  // quando si apre la Dashboard e solo se le credenziali ci sono. Il pannello
  // mostra "Carico..." finché non arriva la prima risposta.
  useEffect(() => {
    if (hasApiKey !== true || activeSection !== "dashboard") return;

    let cancelled = false;

    invoke<UserStats>("get_user_stats", { force: false })
      .then((data) => {
        if (cancelled) return;
        setStats(data);
        setStatsError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("Lettura statistiche profilo fallita:", err);
        setStatsError("Statistiche non disponibili.");
      });

    return () => {
      cancelled = true;
    };
  }, [activeSection, hasApiKey]);

  const refreshStats = () => {
    setStatsLoading(true);
    setStatsError(null);
    invoke<UserStats>("get_user_stats", { force: true })
      .then(setStats)
      .catch((err) => {
        console.error("Aggiornamento statistiche fallito:", err);
        setStatsError("Aggiornamento non riuscito. Riprova.");
      })
      .finally(() => setStatsLoading(false));
  };

  const openProfile = () => {
    invoke("open_ra_profile").catch((err) =>
      console.error("Apertura profilo RetroAchievements fallita:", err),
    );
  };

  const simulateAchievement = () =>
    invoke("simulate_achievement", { cheevo: achievements[0] }).catch((err) =>
      console.error("Simulazione achievement fallita:", err),
    );

  const mockStatus = {
    game_id: 4033,
    game_title: "Mock Game",
    game_icon: "",
    unlocked: 0,
    total: 36,
    hardcore: false,
  };

  const simulateGameStatus = () =>
    invoke("simulate_game_status", { status: mockStatus }).catch((err) =>
      console.error("Simulazione stato gioco fallita:", err),
    );

  const statusList = Object.values(watchStatuses);
  const isSettings = activeSection === "settings";

  return (
    <main className="flex h-screen overflow-hidden bg-ink-900">
      <Sidebar active={activeSection} onSelect={setActiveSection} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-ink-600 bg-ink-950/95 px-6 py-4 backdrop-blur md:px-8">
          <div className="flex min-w-0 flex-col">
            <h1 className="font-display text-xl font-normal text-accent">
              {isSettings ? "Impostazioni" : "Dashboard"}
            </h1>
            <p className="truncate text-xs text-fg-muted">
              {isSettings
                ? "Credenziali, emulatori e aspetto dei toast"
                : "Stato della sessione e ultimi sblocchi"}
            </p>
          </div>

          {!isSettings && hasApiKey !== null && (
            <button
              type="button"
              onClick={
                hasApiKey
                  ? openProfile
                  : () => setActiveSection("settings")
              }
              title={
                hasApiKey
                  ? "Apri il profilo RetroAchievements"
                  : "Configura le credenziali"
              }
              className={`inline-flex shrink-0 items-center gap-2 rounded border px-3 py-1 text-[11px] font-medium transition-colors ${
                hasApiKey
                  ? "border-bar/30 bg-bar/10 text-bar hover:border-bar hover:bg-bar/20"
                  : "border-gold/30 bg-gold/10 text-gold hover:border-gold hover:bg-gold/20"
              }`}
            >
              {stats?.avatar ? (
                <img
                  src={stats.avatar}
                  alt=""
                  className="h-5 w-5 rounded border border-ink-600 object-cover"
                />
              ) : (
                <span
                  className={`status-dot ${
                    hasApiKey ? "bg-bar" : "bg-gold"
                  }`}
                />
              )}
              {hasApiKey
                ? stats?.username ?? "Account collegato"
                : "API key mancante"}
            </button>
          )}
        </header>

        <div className="min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-6 py-6 md:px-8">
            {!isSettings && (
              <>
                <GamePanel game={game} />

                {hasApiKey === true && (
                  <section className="panel flex flex-col gap-4 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-accent/80 pb-2">
                      <div className="flex min-w-0 items-baseline gap-2">
                        <h2 className="font-display text-sm font-normal text-accent">
                          Profilo RetroAchievements
                        </h2>
                        {stats && (
                          <span className="meta truncate">
                            {stats.username}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={refreshStats}
                        disabled={statsLoading}
                        className="btn-ghost -mr-2 px-2 py-1 text-xs"
                      >
                        {statsLoading ? "Aggiorno..." : "Aggiorna"}
                      </button>
                    </div>

                    {stats ? (
                      <>
                        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded border border-ink-600 bg-ink-600 sm:grid-cols-4">
                          <StatCell
                            label="Rank"
                            value={
                              stats.rank
                                ? `#${NUMBER_FORMAT.format(stats.rank)}`
                                : "—"
                            }
                            hint={
                              stats.rank && stats.total_ranked
                                ? `su ${NUMBER_FORMAT.format(
                                    stats.total_ranked,
                                  )}`
                                : undefined
                            }
                          />
                          <StatCell
                            label="Punti"
                            value={NUMBER_FORMAT.format(stats.total_points)}
                            hint={`${NUMBER_FORMAT.format(
                              stats.true_points,
                            )} veri`}
                          />
                          <StatCell
                            label="Completati"
                            value={NUMBER_FORMAT.format(stats.games_completed)}
                            hint={`${NUMBER_FORMAT.format(
                              stats.games_beaten,
                            )} battuti`}
                          />
                          <StatCell
                            label="Giochi giocati"
                            value={NUMBER_FORMAT.format(stats.games_played)}
                          />
                        </dl>
                        {formatUpdatedAt(stats.fetched_at) && (
                          <p className="text-right font-mono text-[10px] text-fg-faint">
                            Aggiornato alle{" "}
                            {formatUpdatedAt(stats.fetched_at)}
                          </p>
                        )}
                        {statsError && (
                          <p className="flex items-center gap-2 text-sm text-danger">
                            <span className="status-dot bg-danger" />
                            {statsError}
                          </p>
                        )}
                      </>
                    ) : statsError ? (
                      <p className="flex items-center gap-2 text-sm text-danger">
                        <span className="status-dot bg-danger" />
                        {statsError}
                      </p>
                    ) : (
                      <dl className="grid animate-pulse grid-cols-2 gap-px overflow-hidden rounded border border-ink-600 bg-ink-600 sm:grid-cols-4">
                        {[0, 1, 2, 3].map((cell) => (
                          <div
                            key={cell}
                            className="flex flex-col gap-2 bg-ink-950 px-3 py-2.5"
                          >
                            <span className="h-2.5 w-10 rounded bg-ink-700" />
                            <span className="h-4 w-16 rounded bg-ink-700" />
                          </div>
                        ))}
                      </dl>
                    )}
                  </section>
                )}

                {stats && stats.recent_completions.length > 0 && (
                  <section className="flex flex-col gap-3">
                    <SectionRule title="Ultimi completamenti" />
                    <div className="flex flex-col">
                      {stats.recent_completions.map((completion) => (
                        <CompletionRow
                          key={`${completion.title}-${completion.awarded_at}`}
                          completion={completion}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {hasApiKey === false && (
                  <div
                    className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded border-y border-r border-gold/30 border-l-2 bg-gold/10 px-4 py-3 text-sm text-gold"
                    style={{ borderLeftColor: "rgb(var(--gold))" }}
                  >
                    <span>
                      Nessuna API key salvata: gli achievement arriveranno senza
                      titolo né badge.
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveSection("settings")}
                      className="font-semibold underline decoration-gold/40 underline-offset-2 transition-colors hover:decoration-gold"
                    >
                      Configura le credenziali
                    </button>
                  </div>
                )}

                {statusList.length > 0 && (
                  <section className="flex flex-col gap-3">
                    <SectionRule
                      title="Stato emulatori"
                      meta={`${statusList.length} ${
                        statusList.length === 1 ? "emulatore" : "emulatori"
                      }`}
                    />
                    <div className="flex flex-col">
                      {statusList.map((status) => (
                        <div
                          key={status.id}
                          className="flex items-start gap-3 border-t border-ink-700/70 py-3 first:border-t-0 first:pt-0"
                        >
                          <span
                            className={`status-dot mt-1.5 ${
                              STATUS_DOT[status.kind]
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-sm font-semibold">
                                {status.emulator}
                              </span>
                              <span className="meta shrink-0">
                                {STATUS_LABEL[status.kind]}
                              </span>
                            </div>
                            <p className="mt-0.5 break-all font-mono text-[11px] text-fg-muted">
                              {status.message}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                <section className="flex flex-col gap-3">
                  <SectionRule title="Achievement recenti" />
                  {history.length === 0 ? (
                    <div className="rounded border border-dashed border-ink-600 px-4 py-8 text-center">
                      <p className="text-sm text-fg-muted">
                        Nessun achievement registrato.
                      </p>
                      <p className="mt-1 text-xs text-fg-faint">
                        Gli sblocchi del gioco in corso compariranno qui.
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col">
                      {history.map((achievement) => (
                        <HistoryRow
                          key={`${achievement.id}-${achievement.title}`}
                          achievement={achievement}
                        />
                      ))}
                    </div>
                  )}
                </section>

                {import.meta.env.DEV && (
                  <details className="panel px-4 py-3 text-sm">
                    <summary className="cursor-pointer font-medium text-fg-muted marker:text-accent">
                      Strumenti di sviluppo
                    </summary>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={simulateAchievement}
                        className="btn-secondary"
                      >
                        Simula achievement
                      </button>
                      <button
                        type="button"
                        onClick={simulateGameStatus}
                        className="btn-secondary"
                      >
                        Simula stato gioco
                      </button>
                    </div>
                  </details>
                )}
              </>
            )}

            {isSettings && <SettingsPage />}
          </div>
        </div>
      </div>
    </main>
  );
}

export default Dashboard;
