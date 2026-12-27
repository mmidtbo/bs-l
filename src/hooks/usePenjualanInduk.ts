import { apiSafe } from "@/lib/api/axios";
import {
  JENIS_SAMPAH,
  PENJUALAN_INDUK,
  type CatatPenjualanIndukPayload,
  type HargaSampahBSI,
  type MasterList,
  type PenjualanIndukResult,
  type PenjualanIndukRiwayatItem,
  type StatusBayar,
} from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

const PRICE_LIMIT = 100;

// The BSI price list is left-joined, so rows must be matched to the chosen BSI.
export function useHargaBsiOptions(idBankSampah?: string) {
  const query = useQuery({
    queryKey: ["jenis-sampah", "harga", "bsi-options", idBankSampah ?? ""],
    enabled: !!idBankSampah,
    queryFn: async (): Promise<HargaSampahBSI[]> => {
      const params = new URLSearchParams({
        page: "1",
        limit: String(PRICE_LIMIT),
        id_bank_sampah: idBankSampah as string,
      });
      const response = await apiSafe.get<MasterList<HargaSampahBSI>>(
        `${JENIS_SAMPAH}/bsi?${params}`,
      );
      if (response.error) throw new Error(response.error);
      return response.data?.data ?? [];
    },
    staleTime: 60 * 1000,
  });

  return {
    prices: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}

export function usePenjualanIndukRiwayat({
  idBankSampah,
  statusBayar,
  page,
  pageSize,
  search,
}: {
  idBankSampah?: string;
  statusBayar?: StatusBayar;
  page: number;
  pageSize: number;
  search?: string;
}) {
  const term = search?.trim() ?? "";
  const query = useQuery({
    queryKey: [
      "penjualan-induk",
      "riwayat",
      idBankSampah ?? "",
      statusBayar ?? "all",
      page,
      pageSize,
      term,
    ],
    queryFn: async (): Promise<MasterList<PenjualanIndukRiwayatItem>> => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pageSize),
      });
      if (idBankSampah) params.set("id_bank_sampah", idBankSampah);
      if (statusBayar) params.set("status_bayar", statusBayar);
      if (term) params.set("search", term);
      const response = await apiSafe.get<MasterList<PenjualanIndukRiwayatItem>>(
        `${PENJUALAN_INDUK}?${params}`,
      );
      if (response.error) throw new Error(response.error);
      return (
        response.data ?? {
          data: [],
          meta: { page, limit: pageSize, total: 0, total_page: 0 },
        }
      );
    },
  });

  const meta = query.data?.meta;
  return {
    records: query.data?.data ?? [],
    total: meta?.total ?? 0,
    totalPages: meta?.total_page ?? 0,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    refetch: query.refetch,
  };
}

export function useCatatPenjualanInduk() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      payload: CatatPenjualanIndukPayload,
    ): Promise<PenjualanIndukResult> => {
      const res = await apiSafe.post<{ data: PenjualanIndukResult }>(
        PENJUALAN_INDUK,
        payload,
      );
      if (res.error) throw new Error(res.error);
      if (!res.data?.data) throw new Error("Data setoran tidak diterima");
      return res.data.data;
    },
    onError: (err) => toast.error(err.message),
    onSuccess: () => {
      toast.success("Setoran ke BSI berhasil disimpan (lunas).");
      // Marking deposits as sent and settling margin updates related views,
      // BSU cash, and the claimable BSI lots in the pengepul sales form.
      queryClient.invalidateQueries({ queryKey: ["penimbangan"] });
      queryClient.invalidateQueries({ queryKey: ["penjualan-induk", "riwayat"] });
      queryClient.invalidateQueries({ queryKey: ["penjualan-pengepul", "antrean"] });
      queryClient.invalidateQueries({ queryKey: ["bank-sampah"] });
    },
  });
}
