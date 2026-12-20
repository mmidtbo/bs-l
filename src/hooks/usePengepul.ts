import { apiSafe } from "@/lib/api/axios";
import {
  PENGEPUL,
  type MasterList,
  type Pengepul,
  type PengepulPayload,
} from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

const EMPTY: MasterList<Pengepul> = {
  data: [],
  meta: { page: 1, limit: 10, total: 0, total_page: 0 },
};

export function usePengepul({
  page,
  pageSize,
}: {
  page: number;
  pageSize: number;
}) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["pengepul", page, pageSize],
    queryFn: async (): Promise<MasterList<Pengepul>> => {
      const response = await apiSafe.get<MasterList<Pengepul>>(
        `${PENGEPUL}?page=${page}&limit=${pageSize}`,
      );
      if (response.error) throw new Error(response.error);
      return response.data ?? EMPTY;
    },
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["pengepul"] });

  const create = useMutation({
    mutationFn: async (payload: PengepulPayload) => {
      const res = await apiSafe.post<{ data: Pengepul }>(PENGEPUL, payload);
      if (res.error) throw new Error(res.error);
      return res.data;
    },
    onError: (err) => toast.error(err.message),
    onSuccess: () => {
      toast.success("Pengepul berhasil ditambahkan.");
      invalidate();
    },
  });

  const update = useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<PengepulPayload>;
    }) => {
      const res = await apiSafe.patch<{ data: Pengepul }>(
        `${PENGEPUL}/${id}`,
        payload,
      );
      if (res.error) throw new Error(res.error);
      return res.data;
    },
    onError: (err) => toast.error(err.message),
    onSuccess: () => {
      toast.success("Pengepul berhasil diperbarui.");
      invalidate();
    },
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiSafe.post<{ data: { message: string } }>(
        `${PENGEPUL}/delete`,
        { id },
      );
      if (res.error) throw new Error(res.error);
      return res.data;
    },
    onError: (err) => toast.error(err.message),
    onSuccess: () => {
      toast.success("Pengepul berhasil dihapus.");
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
    remove,
  };
}
