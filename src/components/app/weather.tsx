import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Cloud, CloudSun, CloudFog, CloudDrizzle, CloudSnow, CloudLightning, MapPin, Search, LocateFixed, CloudRain, Sun } from "lucide-react";
import { z } from "zod";
import { Btn, Sheet, TextInput } from "./ui";

const placeSchema = z.object({ name: z.string(), latitude: z.number(), longitude: z.number(), admin1: z.string().optional(), admin2: z.string().optional(), country: z.string().optional() });
type Place = z.infer<typeof placeSchema>;
const weatherSchema = z.object({ timezone: z.string(), current: z.object({ temperature_2m: z.number(), apparent_temperature: z.number(), relative_humidity_2m: z.number(), weather_code: z.number(), wind_speed_10m: z.number(), time: z.string() }), hourly: z.object({ time: z.array(z.string()), temperature_2m: z.array(z.number()), weather_code: z.array(z.number()) }) });
const areaSchema = z.object({ principalSubdivision: z.string().optional(), city: z.string().optional(), locality: z.string().optional(), localityInfo: z.object({ administrative: z.array(z.object({ name: z.string(), adminLevel: z.number().optional() })).optional() }).optional() });
const zones: Record<string, string> = { "Asia/Jakarta": "WIB", "Asia/Pontianak": "WIB", "Asia/Makassar": "WITA", "Asia/Jayapura": "WIT" };
// Kode cuaca WMO dari Open-Meteo. Kode yang tidak dikenal tidak ditebak.
function condition(code: number) {
  if (code === 0) return { label: "Cerah", Icon: Sun };
  if (code === 1 || code === 2) return { label: "Berawan", Icon: CloudSun };
  if (code === 3) return { label: "Mendung", Icon: Cloud };
  if (code === 45 || code === 48) return { label: "Kabut", Icon: CloudFog };
  if (code >= 51 && code <= 57) return { label: "Gerimis", Icon: CloudDrizzle };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { label: "Hujan", Icon: CloudRain };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: "Salju", Icon: CloudSnow };
  if (code === 95 || code === 96 || code === 99) return { label: "Petir", Icon: CloudLightning };
  return { label: "—", Icon: Cloud };
}
function description(code: number) { return condition(code).label; }
function WeatherIcon({ code, size = 24 }: { code: number; size?: number }) { const { Icon } = condition(code); return <Icon size={size} strokeWidth={1.5} />; }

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
    }, () => setLocationMessage("Pilih daerah"), { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 });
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
  // Nama kecamatan/daerah terdekat untuk lokasi GPS; hasil pencarian sudah membawanya.
  const area = useQuery({
    queryKey: ["weather-area", place?.latitude, place?.longitude], enabled: place?.name === "Lokasimu", staleTime: Infinity, retry: 1,
    queryFn: async ({ signal }) => {
      const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${place?.latitude}&longitude=${place?.longitude}&localityLanguage=id`, { signal });
      if (!res.ok) throw new Error("Nama daerah belum tersedia");
      return areaSchema.parse(await res.json());
    },
  });
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 15_000); return () => clearInterval(timer); }, []);
  const timeZone = weather.data?.timezone;
  const parts = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone }).format(now);
  const isGps = place?.name === "Lokasimu";
  const levels = area.data?.localityInfo?.administrative;
  const district = levels?.find((a) => a.adminLevel === 6)?.name;
  const regency = levels?.find((a) => a.adminLevel === 5)?.name ?? area.data?.city;
  const nearby = isGps ? district ?? area.data?.locality ?? area.data?.city : place?.name;
  const wider = isGps ? regency : place?.admin2 ?? place?.admin1;
  const region = [...new Set([nearby, wider].filter(Boolean))].join(" - ");
  const current = weather.data?.current;
  const nextHours = weather.data?.hourly.time.map((time, i) => ({ time, temp: weather.data?.hourly.temperature_2m[i], code: weather.data?.hourly.weather_code[i] })).filter((h) => current && h.time >= current.time).slice(0, 5) ?? [];
  const hourly = weather.data?.hourly;
  // 04.00 sampai 20.00 hari ini, lalu 00.00 besok (indeks 24).
  const slots = [4, 8, 12, 16, 20, 24].map((i) => ({ hour: `${String(i % 24).padStart(2, "0")}.00`, time: hourly?.time[i], temp: hourly?.temperature_2m[i], code: hourly?.weather_code[i] }));
  return <>
    <div className="flex items-stretch gap-2.5">
    <Btn variant="ghost" onClick={() => setOpen(true)} aria-label="Lihat cuaca dan pilih daerah" className="!h-auto !p-0 !pr-2 !rounded-none !bg-transparent !text-surface border-r border-surface/20 flex-col !items-start !justify-start !gap-1 text-left w-[112px] shrink-0 min-w-0">
      <span className="text-[11px] font-normal">Pukul {parts} {zones[timeZone ?? ""] ?? ""}</span>
      <span className="text-[34px] leading-none font-semibold flex items-center gap-2">{current ? `${Math.round(current.temperature_2m)}°` : "—"}{current && <span role="img" aria-label={description(current.weather_code)}><WeatherIcon code={current.weather_code} size={28} /></span>}</span>
      <span className="text-[11px] font-normal">{isGps ? "Lokasimu:" : "Lokasi:"}</span>
      <span className="text-[11px] font-semibold whitespace-normal leading-snug break-words">{region || (weather.isError ? "Cuaca belum tersedia" : place ? "Memuat lokasi…" : locationMessage)}</span>
    </Btn>
    <ul
      aria-label="Cuaca setiap 4 jam"
      className="flex-1 min-w-0 grid grid-cols-3 gap-y-2.5 content-between text-center text-[10px]"
    >
      {slots.map((h, i) => (
        <li
          key={h.time ?? i}
          className={`flex flex-col items-center gap-0.5 whitespace-nowrap ${
            current && h.time && h.time < current.time ? "opacity-50" : ""
          }`}
        >
          {/* 1. Jam (lebih besar & tegas) */}
          <span className="text-[12px] font-semibold leading-tight">
            {h.hour}
          </span>

          {/* 2. Suhu + Derajat */}
          <span className="font-medium">
            Suhu {h.temp == null ? "—" : `${Math.round(h.temp)}°`}
          </span>

          {/* 3. Jenis Cuaca + Logo Cuaca */}
          {h.code == null ? (
            <span className="h-3" />
          ) : (
            <span className="inline-flex items-center justify-center gap-1 opacity-85">
              <span>{description(h.code)}</span>
              <span role="img" aria-hidden="true" className="inline-flex">
                <WeatherIcon code={h.code} size={12} />
              </span>
            </span>
          )}
        </li>
      ))}
    </ul>

    </div>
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