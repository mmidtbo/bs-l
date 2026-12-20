import { apiSafe } from "@/lib/api/axios";
import {
  WARGA,
  type MasterList,
  type Warga,
  type WargaPayload,
  type WargaUpdatePayload,
} from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

const EMPTY: MasterList<Warga> = {
  data: [],
  meta: { page: 1, limit: 10, total: 0, total_page: 0 },
};

export function useWarga({
  page,
  pageSize,
}: {
  page: number;
  pageSize: number;
}) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["warga", page, pageSize],
    queryFn: async (): Promise<MasterList<Warga>> => {
      const response = await apiSafe.get<MasterList<Warga>>(
        `${WARGA}?page=${page}&limit=${pageSize}`,
      );
      if (response.error) throw new Error(response.error);
      return response.data ?? EMPTY;
    },
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["warga"] });

  const create = useMutation({
    mutationFn: async (payload: WargaPayload) => {
      const res = await apiSafe.post<{ data: Warga }>(WARGA, payload);
      if (res.error) throw new Error(res.error);
      return res.data;
    },
    onError: (err) => toast.error(err.message),
    onSuccess: () => {
      toast.success("Warga berhasil ditambahkan.");
      invalidate();
    },
  });

  const update = useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: WargaUpdatePayload;
    }) => {
      const res = await apiSafe.patch<{ data: Warga }>(
        `${WARGA}/${id}`,
        payload,
      );
      if (res.error) throw new Error(res.error);
      return res.data;
    },
    onError: (err) => toast.error(err.message),
    onSuccess: () => {
      toast.success("Warga berhasil diperbarui.");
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
    isFetching: query.isFetching,
    isError: query.isError,
    refetch: query.refetch,
    create,
    update,
  };
}
