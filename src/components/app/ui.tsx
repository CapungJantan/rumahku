export function CustomSelect({
  value,
  onChange,
  options,
  placeholder = "Pilih...",
  buttonClassName,
}: {
  value: string;
  onChange: (val: string) => void;
  options: DropdownOption[];
  placeholder?: string;
  buttonClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [dropUp, setDropUp] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const selected = options.find((o) => o.value === value);

  // Deteksi ruang bawah layar sebelum membuka menu
  const handleToggle = () => {
    if (!open && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      // Jika sisa ruang bawah kurang dari 220px dan ruang atas lebih lega, buka ke atas
      setDropUp(spaceBelow < 220 && rect.top > spaceBelow);
    }
    setOpen((prev) => !prev);
  };

  return (
    <div className="relative w-full">
      <button
        ref={btnRef}
        type="button"
        onClick={handleToggle}
        className={cn(
          "w-full h-12 rounded-full bg-sand px-5 text-[15px] flex items-center justify-between outline-none transition-all focus:ring-2 focus:ring-terra/40 text-left",
          buttonClassName
        )}
      >
        <span className="flex items-center gap-2.5 truncate">
          {selected?.color && (
            <span
              className="w-3.5 h-3.5 rounded-full shrink-0"
              style={{ backgroundColor: selected.color }}
            />
          )}
          <span className={selected ? "text-ink font-medium" : "text-muted"}>
            {selected ? selected.label : placeholder}
          </span>
          {selected?.sublabel && (
            <span className="text-[12px] text-muted truncate">
              ({selected.sublabel})
            </span>
          )}
        </span>

        <svg
          className={`w-4 h-4 text-muted shrink-0 transition-transform duration-200 ${
            open ? (dropUp ? "-rotate-180 text-terra" : "rotate-180 text-terra") : ""
          }`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
          />

          <ul
            className={cn(
              "absolute left-0 right-0 z-50 max-h-52 overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-float space-y-1",
              dropUp ? "bottom-full mb-2" : "top-full mt-2"
            )}
          >
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <li key={opt.value}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl text-[14px] transition-colors text-left ${
                      isSelected
                        ? "bg-terra/10 text-terra font-semibold"
                        : "hover:bg-sand/60 text-ink"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      {opt.color && (
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: opt.color }}
                        />
                      )}
                      <span>{opt.label}</span>
                    </span>
                    {opt.sublabel && (
                      <span className="text-[12px] text-muted shrink-0 ml-2">
                        {opt.sublabel}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
