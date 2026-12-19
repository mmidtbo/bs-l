import { apiSafe } from "@/lib/api/axios";
import {
  REGISTER,
  type Petugas,
  type RegisterPetugasPayload,
} from "@/lib/types";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

export function usePetugas() {
  const create = useMutation({
    mutationFn: (payload: RegisterPetugasPayload) =>
      apiSafe.post<{ result: Petugas }>(REGISTER, payload),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(
          res.error.includes("sudah ada")
            ? "Username sudah terdaftar."
            : res.error,
        );
        return;
      }
      toast.success("Petugas berhasil ditambahkan.");
    },
  });

  return { create };
}
