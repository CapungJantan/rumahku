import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { HousePlus, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Btn, Chip, Field, TextInput } from "./ui";

export function FamilyStart() {
  const [join, setJoin] = useState(false);
  const [name, setName] = useState("");
  const [family, setFamily] = useState("");
  const [code, setCode] = useState("");
  const qc = useQueryClient();
  const router = useRouter();

  useEffect(() => {
    const invite = sessionStorage.getItem("rumahku-invite");
    if (invite) {
      setCode(invite);
      setJoin(true);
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
    },
    onSuccess: async () => {
      sessionStorage.removeItem("rumahku-invite");
      await qc.invalidateQueries({ queryKey: ["beranda"] });
      await router.invalidate();
    },
  });

  return (
    <section className="py-8">
      <h2 className="font-display text-[30px] leading-tight">
        Rumah untuk keluargamu
      </h2>
      <div className="flex bg-surface rounded-full p-1 mt-6 mb-6">
        <Chip
          active={!join}
          onClick={() => {
            setJoin(false);
            mutation.reset();
          }}
        >
          Buat keluarga
        </Chip>
        <Chip
          active={join}
          onClick={() => {
            setJoin(true);
            mutation.reset();
          }}
        >
          Gabung keluarga
        </Chip>
      </div>
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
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
            !(join ? code.trim() : family.trim())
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
    </section>
  );
}
