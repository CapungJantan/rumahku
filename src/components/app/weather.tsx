import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CloudSun, MapPin, Search, LocateFixed, CloudRain, Sun } from "lucide-react";
import { z } from "zod";
import { Btn, Sheet, TextInput } from "./ui";

const placeSchema = z.object({ name: z.string(), latitude: z.number(), longitude: z.number(), admin1: z.string().optional(), country: z.string().optional() });
type Place = z.infer<typeof placeSchema>;
const weatherSchema = z.object({ current: z.object({ temperature_2m: z.number(), apparent_temperature: z.number(), relative_humidity_2m: z.number(), weather_code: z.number(), wind_speed_10m: z.number(), time: z.string() }), hourly: z.object({ time: z.array(z.string()), temperature_2m: z.array(z.number()), weather_code: z.array(z.number()) }) });
function description(code: number) { return code === 0 ? "Cerah" : code <= 3 ? "Cerah berawan" : code <= 48 ? "Berkabut" : code >= 95 ? "Hujan petir" : code >= 71 && code <= 86 ? "Salju" : "Hujan"; }
function WeatherIcon({ code, size = 24 }: { code: number; size?: number }) { const Icon = code === 0 ? Sun : code <= 3 ? CloudSun : CloudRain; return <Icon size={size} strokeWidth={1.5} />; }

export function Weather() {
  const [place, setPlace] = useState<Place | null>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [locationMessage, setLocationMessage] = useState("Mencari lokasimu…");
  function locate() {
    setLocationMessage("Mencari lokasimu…");
    if (!navigator.geolocation) { setLocationMessage("Pilih daerah"); return; }
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setPlace({ name: "Lokasimu", latitude: coords.latitude, longitude: coords.longitude });
      setLocationMessage("");
    }, () => setLocationMessage("Pilih daerah"), { timeout: 10_000, maximumAge: 300_000 });
  }
  useEffect(() => { locate(); }, []);
  useEffect(() => { const timer = setTimeout(() => setTerm(search.trim()), 350); return () => clearTimeout(timer); }, [search]);
  const weather = useQuery({
    queryKey: ["weather", place?.latitude, place?.longitude], enabled: !!place, staleTime: 300_000, refetchInterval: 300_000, retry: 1,
    queryFn: async ({ signal }) => {
      if (!place) throw new Error("Pilih daerah");
      const params = new URLSearchParams({ latitude: String(place.latitude), longitude: String(place.longitude), current: "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m", hourly: "temperature_2m,weather_code", forecast_days: "2", timezone: "auto" });
      const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal });
      if (!res.ok) throw new Error("Cuaca belum tersedia");
      return weatherSchema.parse(await res.json());
    },
  });
  const places = useQuery({ queryKey: ["weather-places", term], enabled: open && term.length >= 2, queryFn: async ({ signal }) => {
    const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(term)}&count=8&language=id&format=json`, { signal });
    if (!res.ok) throw new Error("Pencarian gagal");
    return z.object({ results: z.array(placeSchema).optional() }).parse(await res.json()).results ?? [];
  } });
  const current = weather.data?.current;
  const nextHours = weather.data?.hourly.time.map((time, i) => ({ time, temp: weather.data?.hourly.temperature_2m[i], code: weather.data?.hourly.weather_code[i] })).filter((h) => current && h.time >= current.time).slice(0, 5) ?? [];
  return <>
    <Btn variant="ghost" onClick={() => setOpen(true)} aria-label="Lihat cuaca dan pilih daerah" className="!h-auto !rounded-none !p-0 !text-surface flex-col !items-start !gap-1 text-left w-full min-w-0">
      <span className="text-[10px] uppercase opacity-75 truncate max-w-full">{place?.name ?? "Cuaca lokal"}</span>
      <span className="text-[25px] font-normal flex items-center gap-2">{current ? `${Math.round(current.temperature_2m)}°` : "—"}{current && <WeatherIcon code={current.weather_code} size={22} />}</span>
      <span className="text-[11px] font-normal opacity-85">{weather.isError ? "Cuaca belum tersedia" : current ? description(current.weather_code) : place ? "Memuat cuaca…" : locationMessage}</span>
    </Btn>
    <Sheet open={open} onClose={() => setOpen(false)} title="Cuaca">
      <div className="space-y-4">
        <div className="bg-terra text-surface rounded-[28px] p-5">
          <p className="text-[12px] flex items-center gap-1"><MapPin size={14} />{place?.name ?? "Belum ada daerah"}</p>
          {current ? <><div className="flex justify-between items-center mt-2"><span className="font-display text-[52px]">{Math.round(current.temperature_2m)}°</span><WeatherIcon code={current.weather_code} size={48} /></div><p className="font-semibold">{description(current.weather_code)}</p><p className="text-[11px] opacity-80 mt-1">Terasa {Math.round(current.apparent_temperature)}° · Lembap {current.relative_humidity_2m}% · Angin {Math.round(current.wind_speed_10m)} km/j</p><p className="text-[10px] opacity-75 mt-2">Diperbarui {current.time.slice(11, 16)}</p></> : <p className="mt-3">{weather.isError ? "Cuaca belum tersedia. Coba lagi." : place ? "Memuat cuaca…" : "Pilih daerah untuk melihat cuaca."}</p>}
        </div>
        {weather.isError && <Btn variant="secondary" onClick={() => weather.refetch()}>Coba lagi</Btn>}
        {nextHours.length > 0 && <div className="grid grid-cols-5 gap-1.5">{nextHours.map((h) => <div key={h.time} className="bg-sand rounded-2xl py-3 flex flex-col items-center gap-1 text-[12px]"><span className="text-muted text-[10px]">{h.time.slice(11, 16)}</span><WeatherIcon code={h.code ?? 0} size={16} /><strong>{Math.round(h.temp ?? 0)}°</strong></div>)}</div>}
        <Btn variant="secondary" className="w-full" onClick={locate}><LocateFixed size={16} />Gunakan lokasi saya</Btn>
        <div className="relative"><Search className="absolute left-4 top-4 text-terra" size={16} /><TextInput aria-label="Cari kota atau daerah" placeholder="Cari kota atau daerah…" className="pl-11" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        {places.isFetching && <p className="text-muted text-sm">Mencari daerah…</p>}
        {places.isError && <p role="alert" className="text-terra text-sm">Pencarian gagal. Coba lagi.</p>}
        {term.length >= 2 && places.isSuccess && places.data.length === 0 && <p className="text-muted text-sm">Daerah tidak ditemukan.</p>}
        {places.data?.map((p) => <Btn key={`${p.latitude}-${p.longitude}`} variant="ghost" className="w-full !h-auto py-3 !justify-start !rounded-none border-b border-line text-left" onClick={() => { setPlace(p); setSearch(""); }}><MapPin size={16} /><span><span className="block text-ink">{p.name}</span><span className="block text-[11px] font-normal text-muted">{[p.admin1, p.country].filter(Boolean).join(" · ")}</span></span></Btn>)}
        <p className="text-muted text-[10px] text-center">Open-Meteo · Waktu setempat</p>
      </div>
    </Sheet>
  </>;
}