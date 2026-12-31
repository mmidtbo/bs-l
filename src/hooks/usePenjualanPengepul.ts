import { apiSafe, ApiError } from "@/lib/api/axios";
import {
  JENIS_SAMPAH,
  PENJUALAN_PENGEPUL,
  type AntreanIndukBsiItem,
  type CatatPenjualanPengepulPayload,
  type HargaSampahPengepul,
  type MasterList,
  type PenjualanPengepulResult,
  type PenjualanPengepulRiwayatItem,
} from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

const PRICE_LIMIT = 100;
const ANTREAN_PAGE_SIZE = 100;

// Pengepul prices are the only valid source for BSI -> pengepul sales.
export function useHargaPengepulOptions(idPengepul?: string) {
  const query = useQuery({
    queryKey: ["jenis-sampah", "harga", "pengepul-options", idPengepul ?? ""],
    enabled: !!idPengepul,
    queryFn: async (): Promise<HargaSampahPengepul[]> => {
      const params = new URLSearchParams({
        page: "1",
        limit: String(PRICE_LIMIT),
        id_pengepul: idPengepul as string,
      });
      const response = await apiSafe.get<MasterList<HargaSampahPengepul>>(
        `${JENIS_SAMPAH}/pengepul?${params}`,
      );
      if (response.error)
        throw new ApiError(response.error, response.status);
      return response.data?.data ?? [];
    },
    staleTime: 60 * 1000,
  });

  return {
    prices: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    loadError: query.error instanceof Error ? query.error.message : null,
    refetch: query.refetch,
  };
}

async function fetchAntreanPage(
  idBankSampah: string,
  page: number,
): Promise<MasterList<AntreanIndukBsiItem>> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(ANTREAN_PAGE_SIZE),
    id_bank_sampah: idBankSampah,
  });
  const response = await apiSafe.get<MasterList<AntreanIndukBsiItem>>(
    `${PENJUALAN_PENGEPUL}/antrean?${params}`,
  );
  if (response.error) throw new ApiError(response.error, response.status);
  return (
    response.data ?? {
      data: [],
      meta: {
        page,
        limit: ANTREAN_PAGE_SIZE,
        total: 0,
        total_page: 0,
      },
    }
  );
}

// BSU -> BSI deposit lots for this BSI that have not been sold to a pengepul.
export function useAntreanIndukBsi(idBankSampah?: string) {
  const query = useQuery({
    queryKey: ["penjualan-pengepul", "antrean", idBankSampah ?? ""],
    enabled: !!idBankSampah,
    staleTime: 0,
    queryFn: async (): Promise<AntreanIndukBsiItem[]> => {
      const first = await fetchAntreanPage(idBankSampah as string, 1);
      const rest = await Promise.all(
        Array.from(
          { length: Math.max(first.meta.total_page - 1, 0) },
          (_, index) => fetchAntreanPage(idBankSampah as string, index + 2),
        ),
      );
      return [first, ...rest].flatMap((page) => page.data);
    },
  });

  return {
    records: query.data ?? [],
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    loadError: query.error instanceof Error ? query.error.message : null,
    refetch: query.refetch,
  };
}

export function usePenjualanPengepulRiwayat({
  idBankSampah,
  idPengepul,
  page,
  pageSize,
  search,
  enabled = true,
}: {
  idBankSampah?: string;
  idPengepul?: string;
  page: number;
  pageSize: number;
  search?: string;
  enabled?: boolean;
}) {
  const term = search?.trim() ?? "";
  const query = useQuery({
    queryKey: [
      "penjualan-pengepul",
      "riwayat",
      idBankSampah ?? "",
      idPengepul ?? "",
      page,
      pageSize,
      term,
    ],
    enabled,
    queryFn: async (): Promise<MasterList<PenjualanPengepulRiwayatItem>> => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pageSize),
      });
      if (idBankSampah) params.set("id_bank_sampah", idBankSampah);
      if (idPengepul) params.set("id_pengepul", idPengepul);
      if (term) params.set("search", term);
      const response = await apiSafe.get<MasterList<PenjualanPengepulRiwayatItem>>(
        `${PENJUALAN_PENGEPUL}?${params}`,
      );
      if (response.error)
        throw new ApiError(response.error, response.status);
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
    loadError: query.error instanceof Error ? query.error.message : null,
    refetch: query.refetch,
  };
}

export function useCatatPenjualanPengepul() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      payload: CatatPenjualanPengepulPayload,
    ): Promise<PenjualanPengepulResult> => {
      const res = await apiSafe.post<{ data: PenjualanPengepulResult }>(
        PENJUALAN_PENGEPUL,
        payload,
      );
      if (res.error) throw new ApiError(res.error, res.status);
      if (!res.data?.data) throw new Error("Data penjualan tidak diterima");
      return res.data.data;
    },
    onError: (err) => toast.error(err.message),
    onSuccess: () => {
      toast.success("Penjualan ke pengepul berhasil disimpan.");
      // Claimed lots disappear from antrean, and BSI cash grows by the margin.
      queryClient.invalidateQueries({ queryKey: ["penjualan-pengepul"] });
      queryClient.invalidateQueries({ queryKey: ["bank-sampah"] });
    },
  });
}
