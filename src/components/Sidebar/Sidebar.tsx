import cheevoBadge from "../../assets/cheevo.png";

type SidebarProps = {
  active: string;
  onSelect: (section: string) => void;
};

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard" },
  { id: "settings", label: "Impostazioni" },
];

function Sidebar({ active, onSelect }: SidebarProps) {
  return (
    <nav className="flex w-56 shrink-0 flex-col border-r border-ink-700/80 bg-ink-950/60 px-3 py-5">
      <div className="flex items-center gap-3 px-2 pb-8">
        <img
          src={cheevoBadge}
          alt=""
          className="h-9 w-9 rounded-md ring-1 ring-ink-600"
        />
        <div className="flex min-w-0 flex-col">
          <span className="font-display text-[15px] font-semibold leading-none tracking-tight">
            customRA
          </span>
          <span className="mt-1 truncate text-[11px] text-fg-muted">
            Overlay RetroAchievements
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        {NAV_ITEMS.map((item) => {
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={isActive ? "page" : undefined}
              className={`group flex items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors ${
                isActive
                  ? "bg-ink-800 text-fg"
                  : "text-fg-muted hover:bg-ink-800/60 hover:text-fg"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors ${
                  isActive
                    ? "bg-ps"
                    : "bg-ink-500 group-hover:bg-fg-faint"
                }`}
              />
              {item.label}
            </button>
          );
        })}
      </div>

      <p className="mt-auto px-2 pt-8 text-[11px] leading-relaxed text-fg-faint">
        Legge i log degli emulatori e mostra i toast sopra la finestra del gioco.
      </p>
    </nav>
  );
}

export default Sidebar;
