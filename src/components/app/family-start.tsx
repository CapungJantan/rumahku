import { Wordmark } from "@/components/app/wordmark";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { Check, HousePlus, KeyRound, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Btn, Field, Mark, TextInput } from "./ui";
import { savePin, syncPinFromCloud } from "@/lib/security-auth";
import { clearInvite, readInvite } from "@/lib/invite";
import { cn } from "@/lib/utils";
import { CreateArt, JoinArt } from "./family-art";

const CHOICES = [
  { key: "create", title: "Buat keluarga", sub: "Untuk orang tua yang baru mulai", Art: CreateArt },
  { key: "join", title: "Gabung keluarga", sub: "Saya punya kode undangan", Art: JoinArt },
] as const;

export function FamilyStart() {
  const [choice, setChoice] = useState<"create" | "join" | null>(null);
  const join = choice === "join";
  const [name, setName] = useState("");
  const [family, setFamily] = useState("");
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [pinAgain, setPinAgain] = useState("");
  // Akun yang sudah punya PIN tidak diminta membuat lagi, agar PIN lama tidak tertimpa.
  const [hasPin, setHasPin] = useState(false);
  const pinReady = hasPin || (pin.length === 6 && pin === pinAgain);

  useEffect(() => {
    void supabase.auth.getUser().then(async ({ data }) => {
      if (data.user && (await syncPinFromCloud(data.user.id))) setHasPin(true);
    });
  }, []);
  const qc = useQueryClient();
  const router = useRouter();

  useEffect(() => {
    const invite = readInvite();
    if (invite) {
      setCode(invite);
      setChoice("join");
    }
  }, []);

  const mutation = useMutation({
    mutationFn: async () => {
      const result = join
        ? await supabase.rpc("join_family", {
            _code: code.trim(),
            _name: name.trim(),
            _relation: "PENDING:Menunggu",
          })
        : await supabase.rpc("create_family", {
            _family: family.trim(),
            _name: name.trim(),
            _relation: "Orang tua",
          });
      if (result.error) throw new Error(result.error.message);
      if (hasPin) return;
      // Keluarga sudah tersimpan: kegagalan PIN tidak boleh menggagalkan langkah ini.
      try {
        const { data } = await supabase.auth.getUser();
        if (!data.user) throw new Error("Sesi tidak ditemukan");
        await savePin(pin, data.user.id);
      } catch {
        toast.error("PIN belum tersimpan. Pasang lagi di Pengaturan.");
      }
    },
    onSuccess: async () => {
      clearInvite();
      await qc.invalidateQueries({ queryKey: ["beranda"] });
      await router.invalidate();
    },
  });

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast.error("Belum bisa keluar. Coba lagi.");
      return;
    }
    await router.navigate({ to: "/", replace: true });
  }

  return (
    <div className="min-h-screen mx-auto max-w-[440px] flex flex-col px-5 py-6 gap-4">
      <div className="flex items-center gap-1.5">
        <Mark className="w-5 h-5 text-terra" />
        <Wordmark className="h-[18px]" />
      </div>

      <div className="bg-terra text-surface rounded-[24px] p-5">
        <h1 className="font-display font-semibold text-[24px] leading-[1.15]">Rumah untuk keluargamu</h1>
        <p className="mt-1.5 opacity-90 text-[13px]">Pilih cara kamu memulai.</p>
      </div>
      <div role="radiogroup" aria-label="Cara memulai" className="grid grid-cols-2 gap-3 pt-1.5">
        {CHOICES.map(({ key, title, sub, Art }) => {
          const active = choice === key;
          return (
            <label
              key={key}
              data-active={active}
              className={cn(
                "group relative flex cursor-pointer flex-col items-center text-center rounded-[24px] border-2 bg-surface p-3 pb-4",
                "motion-safe:transition-all motion-safe:duration-300 active:scale-95 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-terra",
                active
                  ? "border-terra shadow-float motion-safe:-translate-y-1.5"
                  : cn("border-transparent", choice && "opacity-60"),
              )}
            >
              <input
                type="radio"
                name="cara-mulai"
                className="sr-only"
                checked={active}
                onChange={() => {
                  setChoice(key);
                  mutation.reset();
                }}
              />
              {active && (
                <span aria-hidden="true" className="art-pop absolute -top-2 -right-2 w-7 h-7 rounded-full bg-terra text-surface grid place-items-center">
                  <Check size={16} strokeWidth={3} />
                </span>
              )}
              <Art />
              <span className="mt-2 font-semibold text-[14px] leading-tight">{title}</span>
              <span className="mt-1 text-[12px] leading-snug text-muted">{sub}</span>
            </label>
          );
        })}
      </div>
      {choice && (
      <form
        className="bg-surface rounded-[24px] p-5 space-y-3 animate-in fade-in slide-in-from-bottom-3 duration-300"
        onSubmit={(e) => {
          e.preventDefault();
          if (pinReady) mutation.mutate();
        }}
      >
        <Field label="Nama kamu">
          <TextInput
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
          />
        </Field>
        {!hasPin && (
          <div className="space-y-2">
            {[
              { label: "Buat PIN", value: pin, set: setPin },
              { label: "Ulangi PIN", value: pinAgain, set: setPinAgain },
            ].map(({ label, value, set }) => (
              <Field key={label} label={label} icon={KeyRound}>
                <TextInput
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  required
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={value}
                  onChange={(e) => set(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="6 angka"
                />
              </Field>
            ))}
            <p role="status" className={cn("px-4 text-[12px]", pinAgain.length === 6 && pin !== pinAgain ? "text-terra" : "text-muted")}>
              {pinAgain.length === 6 && pin !== pinAgain
                ? "PIN tidak sama. Coba ulangi."
                : "PIN dipakai untuk membuka Ruma saat layar terkunci."}
            </p>
          </div>
        )}
        {join ? (
          <Field label="Kode undangan">
            <TextInput
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={30}
            />
          </Field>
        ) : (
          <Field label="Nama keluarga">
            <TextInput
              required
              value={family}
              onChange={(e) => setFamily(e.target.value)}
              maxLength={100}
              placeholder="Keluarga…"
            />
          </Field>
        )}
        {mutation.isError && (
          <p role="alert" className="text-terra text-sm">
            {mutation.error.message}
          </p>
        )}
        <Btn
          className="w-full"
          disabled={
            mutation.isPending ||
            !name.trim() ||
            !(join ? code.trim() : family.trim()) ||
            !pinReady
          }
        >
          {join ? <Users size={18} /> : <HousePlus size={18} />}
          {mutation.isPending
            ? "Menyimpan…"
            : join
            ? "Kirim permintaan gabung"
            : "Buat keluarga"}
        </Btn>
      </form>
      )}

      <button type="button" className="mx-auto py-2 text-[13px] font-semibold text-terra" onClick={signOut}>
        Keluar akun
      </button>
    </div>
  );
}
