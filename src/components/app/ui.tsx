import { Wordmark } from "@/components/app/wordmark";
import { createPortal } from "react-dom";
import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import { Children, createContext, isValidElement, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes } from "react";
import {
  ArrowLeft, Banknote, Bell, CalendarDays, ChevronRight, Clock, KeyRound, LogOut, Mail, Pencil,
  Shapes, User, Wallet, X, type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { useScrollState } from "@/lib/use-scroll-state";
import { initial } from "@/lib/format";

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="12 14 76 68" className={className} aria-hidden="true" fill="currentColor">
      <polygon points="50,14 88,48 80,56 50,29 20,56 12,48" />
      <polygon points="50,40 88,74 80,82 50,55 20,82 12,74" />
    </svg>
  );
}
export function Brand({ tone = "ink" }: { tone?: "ink" | "surface" }) {
  return (
    <Link to="/beranda" className={cn("flex items-center gap-1.5 h-7 shrink-0", tone === "ink" ? "text-ink" : "text-surface")} aria-label="Ruma, ke Beranda">
      <Mark className={cn("w-[18px] h-[18px]", tone === "ink" ? "text-terra" : "text-surface")} />
      <Wordmark className="h-[17px]" />
    </Link>
  );
}

export function Header({
  title,
  meName = "Saya",
  familyName = "Keluarga",
  tone = "ink",
}: {
  title?: string;
  subtitle?: string;
  meName?: string;
  familyName?: string;
  onBell?: () => void;
  tone?: "ink" | "surface";
}) {
  const router = useRouter();
  const [panel, setPanel] = useState<"none" | "profile" | "alerts">("none");
  const [confirmOut, setConfirmOut] = useState(false);
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    const { error } = await supabase.auth.signOut();
    if (error) {
      setBusy(false);
      toast.error("Belum bisa keluar. Coba lagi.");
      return;
    }
    await router.invalidate();
    setPanel("none");
    setConfirmOut(false);
    setBusy(false);
    await router.navigate({ to: "/", replace: true });
  }

    return (
    <>
      {/* Header Freeze (Sticky) Berlatar Terakota */}
      <div className="sticky top-0 z-30 h-16 px-5 flex items-center justify-between bg-terra text-surface shadow-xs">
        {/* Sisi Kiri: Nama Ruma */}
        <Link to="/beranda" aria-label="Ruma, ke Beranda" className="flex items-center h-10 min-w-0">
          <Wordmark className="h-[20px]" />
        </Link>

        {/* Tengah: Judul Laman */}
        {title && (
          <span className="font-display font-semibold text-[15px] text-surface/85 truncate mx-2">
            {title}
          </span>
        )}

        {/* Sisi Kanan: Logo, membuka menu profil */}
        <button
          type="button"
          onClick={() => { setConfirmOut(false); setPanel("profile"); }}
          aria-label="Buka profil"
          className="w-10 h-10 shrink-0 rounded-full grid place-items-center active:scale-95 transition-transform"
        >
          <span className="w-10 h-10 shrink-0 rounded-full bg-surface text-terra grid place-items-center shadow-xs">
            <Mark className="w-5 h-5" />
          </span>
        </button>
      </div>

      {/* Lembar Notifikasi */}
      <Sheet open={panel === "alerts"} onClose={() => setPanel("none")} title="Pengingat & Notifikasi">
        <div className="py-6 text-center text-muted text-[13px]">
          Tidak ada notifikasi baru saat ini.
        </div>
      </Sheet>

      {/* Lembar Profil */}
      <Sheet open={panel === "profile"} onClose={() => { setPanel("none"); setConfirmOut(false); }} title="Profil">
        <div className="space-y-3 pb-2">
          <div className="flex items-center gap-3 bg-sand rounded-[22px] p-4">
            <Avatar name={meName} size={52} />
            <div className="min-w-0">
              <p className="font-semibold text-[15px] break-words">{meName}</p>
              <p className="text-muted text-[12px] mt-0.5 break-words">{familyName}</p>
            </div>
          </div>
          <Btn variant="secondary" className="w-full !justify-start !px-4" onClick={() => { setConfirmOut(false); setPanel("alerts"); }}>
            <Bell size={18} />
            <span className="flex-1 text-left">Notifikasi</span>
            <ChevronRight size={16} />
          </Btn>
          {confirmOut ? (
            <div className="bg-terra/10 rounded-[22px] p-4">
              <p className="text-[13px]">Keluar dari Ruma? Data keluarga tetap tersimpan dan kamu bisa masuk lagi kapan saja.</p>
              <div className="flex gap-2 mt-3">
                <Btn variant="secondary" className="flex-1 !h-11" onClick={() => setConfirmOut(false)}>Batal</Btn>
                <Btn className="flex-1 !h-11" disabled={busy} onClick={signOut}>{busy ? "Keluar…" : "Ya, Keluar"}</Btn>
              </div>
            </div>
          ) : (
            <Btn variant="secondary" className="w-full" onClick={() => setConfirmOut(true)}>
              <LogOut size={18} />
              Keluar
            </Btn>
          )}
        </div>
      </Sheet>
    </>
  );
}


const TABS = [
  { to: "/beranda", label: "Beranda", icon: <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><rect x="4" y="4" width="6" height="6" rx="1.5" /><rect x="14" y="4" width="6" height="6" rx="1.5" /><rect x="4" y="14" width="6" height="6" rx="1.5" /><rect x="14" y="14" width="6" height="6" rx="1.5" /></svg> },
  { to: "/keuangan", label: "Keuangan", icon: <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="3" /></svg> },
  { to: "/kalender", label: "Kalender", icon: <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M4 10h16" /></svg> },
  { to: "/keluarga", label: "Keluarga", icon: <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5" /><path d="M5 20c0-4 3-6 7-6s7 2 7 6" /></svg> },
  { to: "/pengaturan", label: "Pengaturan", icon: <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg> },
] as const;

export function TabBar() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { scrolling } = useScrollState();
  return (
    <div className="fixed bottom-0 inset-x-0 z-30 pointer-events-none">
      <div className="mx-auto max-w-[440px] sm:max-w-[640px] px-4 app-tab-offset pointer-events-auto">
        <nav aria-label="Menu utama" className={cn(
          "h-[var(--app-tab-height)] border border-line shadow-float flex p-1.5 text-[11px] sm:text-[13px] font-medium text-muted rounded-full backdrop-blur-sm transition-colors duration-300",
          scrolling ? "bg-surface/70" : "bg-surface",
        )}>

          {TABS.map((t) => {
            const active = path === t.to || path.startsWith(t.to + "/");
            return (
              <Link
                key={t.to}
                to={t.to}
                preload="intent"
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex-1 flex flex-col items-center gap-0.5 py-2 rounded-full transition-all duration-150 active:scale-95 select-none",
                  active ? "bg-terra/10 text-terra font-semibold" : "hover:text-ink"
                )}
              >
                {t.icon}
                {t.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}



export function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return <main className={cn("stagger px-5 app-content-clearance space-y-2.5", className)}>{children}</main>;
}

export function Card({ children, className, onClick }: { children: ReactNode; className?: string; onClick?: (() => void) | undefined }) {
  return <section onClick={onClick} className={cn("bg-surface rounded-[20px] p-3.5", className)}>{children}</section>;
}

export function SectionTitle({ children, action, to, onClick }: { children: ReactNode; action?: string; to?: string; onClick?: () => void }) {
  const pill = "inline-flex shrink-0 items-center gap-1 rounded-full bg-sand py-1.5 pl-3 pr-2 text-[12px] font-semibold text-terra";
  const label = <>{action}<ChevronRight size={14} aria-hidden="true" /></>;
  return (
    <div className="flex items-center justify-between gap-2">
      <h2 className="font-semibold text-[15px]">{children}</h2>
      {action && (to ? <Link to={to} className={pill}>{label}</Link>
        : <button type="button" onClick={onClick} className={pill}>{label}</button>)}
    </div>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-[11px] font-semibold tracking-[0.14em] uppercase text-muted", className)}>{children}</p>;
}

export function Btn({ variant = "primary", className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "soft" | "ghost" }) {
  return (
    <button {...p} className={cn(
      "h-12 rounded-full font-semibold text-[15px] inline-flex items-center justify-center gap-2 px-5 transition-opacity disabled:opacity-50",
      variant === "primary" && "bg-terra text-surface",
      variant === "secondary" && "bg-surface border border-line text-ink",
      variant === "soft" && "bg-sand text-terra",
      variant === "ghost" && "text-terra",
      className)} />
  );
}

export function BackRow({ to, title, sub, children }: { to: string; title?: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <Link to={to} aria-label="Kembali" className="w-11 h-11 rounded-full bg-surface border border-line grid place-items-center shrink-0"><ArrowLeft size={18} /></Link>
      <div className="flex-1 min-w-0">
        {title && <p className="font-display font-semibold text-[20px] leading-tight truncate">{title}</p>}
        {sub && <p className="text-muted text-[13px] truncate">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

// Kolom isian tipe A ringkas: kapsul satu baris berisi ikon, label di kiri, isian di kanan.
const InField = createContext(false);
const PILL_CONTROL = "h-11 rounded-full bg-sand px-4 text-[15px] outline-none focus:ring-2 focus:ring-terra/40";
const FIELD_CONTROL = "h-8 w-full rounded-none bg-transparent px-0 py-0 text-right text-[15px] leading-8 focus:ring-0";

// Ikon dipilih otomatis dari teks label; bisa diganti lewat prop `icon`.
function iconFor(label: string): LucideIcon {
  const t = label.toLowerCase();
  if (/tanggal|jatuh tempo|deadline|tahun/.test(t)) return CalendarDays;
  if (/jam/.test(t)) return Clock;
  if (/dompet|masuk ke|dari mana|dipinjamkan/.test(t)) return Wallet;
  if (/nominal|total|biaya|cicilan|setoran|terkumpul|terbayar|diterima|dibayar/.test(t)) return Banknote;
  if (/kategori|jenis|tipe|periode|warna/.test(t)) return Shapes;
  if (/email/.test(t)) return Mail;
  if (/sandi|kode/.test(t)) return KeyRound;
  if (/pihak|nama kamu|lengkap|peserta|pemilik|kepada|penanggung|peran|hubungan|posisi/.test(t)) return User;
  return Pencil;
}

export function Field({ label, children, className, icon, action, as: Tag = "label" }: {
  label: string; children: ReactNode; className?: string; icon?: LucideIcon; action?: ReactNode; as?: "label" | "div";
}) {
  const Icon = icon ?? iconFor(label);
  return (
    <Tag
      data-field=""
      className={cn(
        "relative flex min-h-11 min-w-0 flex-wrap items-center gap-x-2 rounded-[22px] bg-sand px-4 py-1.5 focus-within:ring-2 focus-within:ring-terra/40 has-[[aria-expanded=true]]:ring-2 has-[[aria-expanded=true]]:ring-terra/40",
        // Isian tinggi (cerita, pilihan warna) disusun ke bawah
        "has-[textarea]:flex-col has-[textarea]:items-stretch has-[textarea]:py-3 has-[>div>.grid]:flex-col has-[>div>.grid]:items-stretch has-[>div>.grid]:py-3",
        "[&_textarea]:!border-0 [&_textarea]:!bg-transparent [&_textarea]:!p-0 [&_textarea]:!ring-0 [&_textarea]:!outline-none",
        className
      )}
    >
      <span className="flex shrink-0 items-center gap-2">
        <Icon size={16} aria-hidden="true" className="shrink-0 text-terra" />
        <span className="select-none text-[12px] text-muted-foreground">{label}</span>
      </span>
      <div className="min-w-[5.5rem] flex-1">
        <InField.Provider value={true}>{children}</InField.Provider>
      </div>
      {action}
    </Tag>
  );
}

export function TextInput({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) {
  const inField = useContext(InField);
  return (
    <input
      {...p}
      className={cn(
        "w-full placeholder:text-muted placeholder:text-[14px]",
        PILL_CONTROL,
        className,
        inField && FIELD_CONTROL,
        inField && "[&::-webkit-date-and-time-value]:text-right"
      )}
    />
  );
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  placeholder?: string;
}

export function Select({
  className,
  children,
  value,
  onChange,
  placeholder = "Pilih...",
}: SelectProps) {
  const options: DropdownOption[] = useMemo(() => {
    const opts: DropdownOption[] = [];
    Children.forEach(children, (child) => {
      if (isValidElement<{ value?: string | number; children?: ReactNode }>(child) && child.type === "option") {
        const val = String(child.props.value ?? "");
        // Isi <option> bisa berupa beberapa potongan teks: gabungkan tanpa koma
        const label = Children.toArray(child.props.children).join("") || val;
        opts.push({ value: val, label });
      }
    });
    return opts;
  }, [children]);

  return (
    <CustomSelect
      value={String(value ?? "")}
      onChange={(val) => {
        if (onChange) {
          const synth = {
            target: { value: val },
            currentTarget: { value: val },
          } as unknown as React.ChangeEvent<HTMLSelectElement>;
          onChange(synth);
        }
      }}
      options={options}
      placeholder={placeholder}
      buttonClassName={className ?? undefined}
    />
  );
}

export interface DropdownOption {
  value: string;
  label: string;
  sublabel?: string;
  color?: string;
}

const COLOR_HEX_MAP: Record<string, string> = {
  ink: "#222222",
  terra: "#C65A33",
  yellow: "#E5A93C",
  orange: "#E67E22",
  pink: "#D85A8A",
  navy: "#244B7A",
  sky: "#2980B9",
  teal: "#16A085",
  green: "#2D8A4E",
  sage: "#6F8F72",
  purple: "#7D3C98",
  rose: "#C0392B",
  brown: "#5D4037",
  steel: "#4A5568",
};

function getDisplayColor(color?: string) {
  if (!color) return undefined;
  if (color.startsWith("#") || color.startsWith("rgb")) return color;
  return COLOR_HEX_MAP[color] ?? color;
}

const OPTION_H = 44;
const VISIBLE_OPTIONS = 4;
const MENU_GAP = 8;

type MenuPosition = { left: number; width: number; maxHeight: number; top?: number; bottom?: number };

/** Menu setinggi maksimal 4 pilihan; dibuka ke atas bila ruang di bawah tidak cukup. */
export function menuPosition(
  rect: { top: number; bottom: number; left: number; width: number },
  count: number,
): MenuPosition {
  const shown = Math.max(1, Math.min(count, VISIBLE_OPTIONS));
  // tinggi pilihan + jarak antar pilihan + bantalan dan garis tepi kotak
  const height = shown * OPTION_H + (shown - 1) * 4 + 14;
  const viewport = window.visualViewport?.height ?? window.innerHeight;
  const below = viewport - rect.bottom - MENU_GAP * 2;
  const above = rect.top - MENU_GAP * 2;
  const base = { left: rect.left, width: rect.width };
  return below < height && above > below
    ? { ...base, bottom: window.innerHeight - rect.top + MENU_GAP, maxHeight: Math.min(height, above) }
    : { ...base, top: rect.bottom + MENU_GAP, maxHeight: Math.min(height, below) };
}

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
  placeholder?: string | undefined;
  buttonClassName?: string | undefined;
}) {
  const inField = useContext(InField);
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState<MenuPosition | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const selected = options.find((o) => o.value === value);
  const dropUp = menu?.bottom !== undefined;

  // Posisi menu dihitung terhadap layar, mengikuti kolomnya saat layar digulir.
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const btn = btnRef.current;
      if (!btn) return;
      const anchor = (inField && btn.closest("[data-field]")) || btn;
      setMenu(menuPosition(anchor.getBoundingClientRect(), options.length));
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, inField, options.length]);

  // Saat dibuka, pilihan yang sedang aktif langsung terlihat.
  const ready = open && menu !== null;
  useEffect(() => {
    if (!ready) return;
    const list = listRef.current;
    const active = list?.querySelector<HTMLElement>('[data-selected="true"]');
    if (list && active) list.scrollTop = active.offsetTop - list.clientHeight / 2 + active.offsetHeight / 2;
  }, [ready]);

  const handleToggle = () => {
    setMenu(null);
    setOpen((prev) => !prev);
  };

  return (
    <div className={cn("w-full", !inField && "relative")}>
      {/* Tombol Kolom Dropdown */}
      <button
        ref={btnRef}
        type="button"
        onClick={handleToggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(
          "w-full flex items-center justify-between gap-2 transition-all text-left",
          PILL_CONTROL,
          open && !inField && "ring-2 ring-terra/40",
          buttonClassName,
          inField && FIELD_CONTROL,
          // Di dalam kolom, garis tepi milik kapsul kolomnya, bukan tombol.
          inField && "justify-end outline-none focus-visible:outline-none"
        )}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          {selected?.color && (
            <span
              className="w-3.5 h-3.5 rounded-full shrink-0"
              style={{ backgroundColor: getDisplayColor(selected.color) }}
            />
          )}
          <span className={selected ? "text-ink font-medium" : "text-muted text-[14px]"}>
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

      {/* Menu Pilihan Melayang & Penutup Luar */}
      {open && menu && createPortal(
        <div data-swipe-ignore="true">
          {/* Latar transparan penutup instan untuk sentuhan HP */}
          <button
            type="button"
            aria-label="Tutup pilihan"
            onClick={(e) => {
              e.preventDefault();
              setOpen(false);
            }}
            className="fixed inset-0 z-[100] cursor-default bg-transparent"
          />

          {/* Kotak daftar opsi */}
          <ul
            ref={listRef}
            role="listbox"
            style={menu}
            className="fixed z-[101] touch-pan-y overflow-y-auto overscroll-contain rounded-2xl border border-line bg-surface p-1.5 shadow-2xl space-y-1"
          >
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <li key={opt.value}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-selected={isSelected}
                    onClick={(e) => {
                      // Cegah <label> pembungkus meneruskan klik dan membuka menu lagi.
                      e.preventDefault();
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full h-11 flex items-center justify-between px-4 rounded-xl text-[14px] transition-colors text-left active:scale-[0.99] ${
                      isSelected
                        ? "bg-terra/10 text-terra font-semibold"
                        : "hover:bg-sand/60 active:bg-sand text-ink"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      {opt.color && (
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: getDisplayColor(opt.color) }}
                        />
                      )}
                      <span className="truncate">{opt.label}</span>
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
        </div>,
        document.body
      )}
    </div>
  );
}

export function Chip({ active, children, onClick, className }: { active?: boolean; children: ReactNode; onClick?: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cn("h-10 shrink-0 rounded-full px-4 text-[14px] font-medium whitespace-nowrap transition-colors", active ? "bg-terra text-surface" : "text-muted", className)}>
      {children}
    </button>
  );
}

const AV = ["bg-terra text-surface", "bg-sage text-surface", "bg-clay text-ink"];
export function Avatar({ name, idx = 0, size = 44, ring, src }: { name?: string | null; idx?: number; size?: number; ring?: boolean; src?: string | null }) {
  return (
    <div className={cn("rounded-full grid place-items-center font-bold shrink-0 overflow-hidden", AV[idx % 3], ring && "ring-2 ring-surface")} style={{ width: size, height: size, fontSize: size * 0.36 }} aria-hidden="true">
      {src ? <img src={src} alt="" className="w-full h-full object-cover" /> : initial(name)}
    </div>
  );
}

export function Badge({ children, tone = "terra" }: { children: ReactNode; tone?: "terra" | "sage" | "ink" }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold whitespace-nowrap",
      tone === "terra" && "bg-terra/10 text-terra", tone === "sage" && "bg-sage/15 text-sage", tone === "ink" && "bg-ink/80 text-surface")}>{children}</span>
  );
}

export function Empty({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="text-center py-8 px-4">
      <Mark className="w-8 h-8 text-clay mx-auto mb-3" />
      <p className="font-semibold">{title}</p>
      {text && <p className="text-muted text-[13px] mt-1">{text}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Loading() {
  return <div className="space-y-3 pt-2" aria-busy="true" aria-label="Memuat">{[0, 1, 2].map((i) => <div key={i} className="h-24 rounded-[28px] bg-surface/70 animate-pulse" />)}</div>;
}

export function Sheet({
  open,
  onClose,
  title,
  hideClose = false,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  hideClose?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const [show, setShow] = useState(open);
  useEffect(() => {
    if (open) {
      setShow(true);
      return undefined;
    }
    const t = setTimeout(() => setShow(false), 200);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevTouch = document.body.style.touchAction;

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    document.body.style.touchAction = "none";

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.touchAction = prevTouch;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);

  if (!show) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Latar belakang redup murni tanpa beban GPU blur */}
      <button
        aria-label="Tutup"
        onClick={onClose}
        onTouchMove={(e) => e.preventDefault()}
        className={cn(
          "absolute inset-0 bg-black/60 transition-opacity duration-200",
          open ? "opacity-100" : "opacity-0"
        )}
      />

      {/* Kotak kartu melayang di tengah */}
      <div
        className={cn(
          "relative w-full max-w-[420px] sm:max-w-[600px] bg-surface rounded-[26px] max-h-[85vh] overflow-y-auto overscroll-contain shadow-2xl transition-all duration-200 flex flex-col",
          className,
          open ? "scale-100 opacity-100" : "scale-95 opacity-0"
        )}
      >
        {(title || !hideClose) && (
          <div className="sticky top-0 bg-surface pt-4 pb-3 px-5 z-10 flex items-center justify-between border-b border-line/40">
            {title ? (
              <h2 className="font-display font-semibold text-[20px] text-ink">{title}</h2>
            ) : (
              <span />
            )}
            {!hideClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup"
                className="w-8 h-8 rounded-full bg-sand/60 grid place-items-center text-muted hover:text-ink transition-colors"
              >
                <X size={18} />
              </button>
            )}
          </div>
        )}
        <div className="p-5 flex-1">{children}</div>
      </div>
    </div>
  );
}

export function ProgressBar({ pct, tone = "terra" }: { pct: number; tone?: "terra" | "sage" | "surface" }) {
  return (
    <div className={cn("h-1.5 rounded-full overflow-hidden", tone === "surface" ? "bg-surface/30" : "bg-line")} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full", tone === "terra" && "bg-terra", tone === "sage" && "bg-sage", tone === "surface" && "bg-surface")} style={{ width: `${Math.max(2, Math.min(100, pct))}%` }} />
    </div>
  );
}

export function Ring({ pct, size = 48, stroke = 4, children }: { pct: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--terra)" strokeWidth={stroke} strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} strokeLinecap="round" />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}
