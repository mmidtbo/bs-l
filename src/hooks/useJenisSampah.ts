import { apiSafe } from "@/lib/api/axios";
import {
  JENIS_SAMPAH,
  type CreateJenisSampahPayload,
  type JenisSampah,
  type MasterList,
  type UpdateJenisSampahPayload,
} from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

const EMPTY: MasterList<JenisSampah> = {
  data: [],
  meta: { page: 1, limit: 10, total: 0, total_page: 0 },
};

export function useJenisSampah({
  page,
  pageSize,
}: {
  page: number;
  pageSize: number;
}) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["jenis-sampah", page, pageSize],
    queryFn: async (): Promise<MasterList<JenisSampah>> => {
      const response = await apiSafe.get<MasterList<JenisSampah>>(
        `${JENIS_SAMPAH}?page=${page}&limit=${pageSize}`,
      );
      if (response.error) throw new Error(response.error);
      return response.data ?? EMPTY;
    },
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["jenis-sampah"] });

  const create = useMutation({
    mutationFn: (payload: CreateJenisSampahPayload) =>
      apiSafe.post<{ data: JenisSampah }>(JENIS_SAMPAH, payload),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Jenis sampah berhasil ditambahkan.");
      invalidate();
    },
  });

  const update = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateJenisSampahPayload;
    }) =>
      apiSafe.patch<{ data: JenisSampah }>(`${JENIS_SAMPAH}/${id}`, payload),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Jenis sampah berhasil diperbarui.");
      invalidate();
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) =>
      apiSafe.post<{ data: { message: string } }>(`${JENIS_SAMPAH}/delete`, {
        id,
      }),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Jenis sampah berhasil dihapus.");
      invalidate();
    },
  });

  const meta = query.data?.meta;

  return {
    records: query.data?.data ?? [],
    meta,
    total: meta?.total ?? 0,
    totalPages: meta?.total_page ?? 0,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    create,
    update,
    remove,
  };
}
