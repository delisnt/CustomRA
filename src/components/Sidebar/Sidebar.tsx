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
    <nav className="bg-slate-800 text-white w-48 min-h-screen flex flex-col gap-1 p-4">
      {NAV_ITEMS.map((item) => (
        <button
          key={item.id}
          onClick={() => onSelect(item.id)}
          className={`text-left px-3 py-2 rounded ${
            active === item.id ? "bg-slate-600" : "hover:bg-slate-700"
          }`}
        >
          {item.label}
        </button>
      ))}
    </nav>
  );
}

export default Sidebar;
