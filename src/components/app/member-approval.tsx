import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, UserCheck, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Btn } from "./ui";

interface Member {
  id: string;
  name: string;
  relation: string;
}

const POSISI_KELUARGA = [
  "Orang tua",
  "Suami / Istri",
  "Anak",
  "Kakek / Nenek",
  "Saudara",
  "Kerabat",
];

export function MemberApproval({ members }: { members: Member[] }) {
  const qc = useQueryClient();
  const [selectedRoles, setSelectedRoles] = useState<Record<string, string>>({});

  const pendingMembers = members.filter((m) =>
    m.relation?.startsWith("PENDING:")
  );

  const approveMutation = useMutation({
    mutationFn: async ({
      memberId,
      relation,
    }: {
      memberId: string;
      relation: string;
    }) => {
      // Jadikan role 'parent' jika posisi yang dipilih adalah Orang tua atau Suami / Istri
      const isParentRole =
        relation === "Orang tua" || relation === "Suami / Istri";

      const { error } = await (supabase.rpc as any)("approve_and_set_role", {
        _member_id: memberId,
        _relation: relation,
        _make_parent: isParentRole,
      });

      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Anggota baru disetujui dan perannya berhasil diatur.");
      await qc.invalidateQueries({ queryKey: ["beranda"] });
    },
    onError: (err: Error) => {
      toast.error(err.message || "Gagal menyetujui anggota.");
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async (memberId: string) => {
      const { error } = await supabase
        .from("family_members")
        .delete()
        .eq("id", memberId);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Permintaan bergabung ditolak.");
      await qc.invalidateQueries({ queryKey: ["beranda"] });
    },
    onError: (err: Error) => {
      toast.error(err.message || "Gagal menolak permintaan.");
    },
  });

  if (pendingMembers.length === 0) return null;

  return (
    <section className="bg-surface rounded-[28px] p-5 border-2 border-terra/30 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-terra font-semibold text-[15px]">
          <UserCheck size={18} />
          <h2>Permintaan Anggota Baru ({pendingMembers.length})</h2>
        </div>
      </div>

      <div className="space-y-3">
        {pendingMembers.map((member) => {
          const chosenRole = selectedRoles[member.id] || "Anak";
          const isBusy =
            approveMutation.isPending || rejectMutation.isPending;

          return (
            <div
              key={member.id}
              className="rounded-2xl bg-sand p-3.5 space-y-3"
            >
              <div>
                <p className="font-semibold text-[14px]">{member.name}</p>
                <p className="text-[11px] text-muted">
                  Meminta bergabung · Pilih posisi peran di bawah
                </p>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={chosenRole}
                  disabled={isBusy}
                  onChange={(e) =>
                    setSelectedRoles((prev) => ({
                      ...prev,
                      [member.id]: e.target.value,
                    }))
                  }
                  className="flex-1 h-10 px-3 rounded-xl bg-surface border border-line text-[13px] font-medium"
                >
                  {POSISI_KELUARGA.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>

                <Btn
                  type="button"
                  disabled={isBusy}
                  className="!h-10 !px-3.5"
                  onClick={() =>
                    approveMutation.mutate({
                      memberId: member.id,
                      relation: chosenRole,
                    })
                  }
                >
                  <Check size={16} />
                  Setujui
                </Btn>

                <Btn
                  type="button"
                  variant="ghost"
                  disabled={isBusy}
                  className="!h-10 !px-2.5 text-terra"
                  aria-label="Tolak permintaan"
                  onClick={() => rejectMutation.mutate(member.id)}
                >
                  <X size={16} />
                </Btn>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
