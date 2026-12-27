import { apiSafe } from "@/lib/api/axios";
import {
  JENIS_SAMPAH,
  PENIMBANGAN,
  WARGA,
  type CatatPenimbanganPayload,
  type CatatPenimbanganResponse,
  type CatatPenimbanganResult,
  type HargaSampahBSU,
  type MasterList,
  type PenimbanganRiwayatItem,
  type PenimbanganRiwayatResponse,
  type PenimbanganSummary,
  type StatusSetor,
  type Warga,
} from "@/lib/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

const PRICE_LIMIT = 100;

// The BSU price endpoint already returns only jenis with a price for that bank.
export function useHargaBsuOptions(idBankSampah?: string) {
  const query = useQuery({
    queryKey: ["jenis-sampah", "harga", "bsu-options", idBankSampah ?? ""],
    enabled: !!idBankSampah,
    queryFn: async (): Promise<HargaSampahBSU[]> => {
      const params = new URLSearchParams({
        page: "1",
        limit: String(PRICE_LIMIT),
        id_bank_sampah: idBankSampah as string,
      });
      const response = await apiSafe.get<MasterList<HargaSampahBSU>>(
        `${JENIS_SAMPAH}/bsu?${params}`,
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

export function useWargaOptions({
  idBankSampah,
  search,
}: {
  idBankSampah?: string;
  search?: string;
}) {
  const term = search?.trim() ?? "";
  const query = useQuery({
    queryKey: ["warga", "options", idBankSampah ?? "", term],
    enabled: !!idBankSampah,
    queryFn: async (): Promise<Warga[]> => {
      const params = new URLSearchParams({
        page: "1",
        limit: String(PRICE_LIMIT),
        id_bank_sampah: idBankSampah as string,
      });
      if (term) params.set("search", term);
      const response = await apiSafe.get<MasterList<Warga>>(`${WARGA}?${params}`);
      if (response.error) throw new Error(response.error);
      // Deactivated warga must not be selectable for new deposits.
      return (response.data?.data ?? []).filter(
        (item) => item.status !== "nonaktif",
      );
    },
    staleTime: 60 * 1000,
  });

  return {
    options: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}

async function fetchPenimbanganPage({
  idBankSampah,
  page,
  pageSize,
  search,
  statusSetor,
  dari,
  sampai,
}: {
  idBankSampah: string;
  page: number;
  pageSize: number;
  search?: string;
  statusSetor?: StatusSetor;
  dari?: string;
  sampai?: string;
}): Promise<PenimbanganRiwayatResponse> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(pageSize),
    id_bank_sampah: idBankSampah,
  });
  if (search) params.set("search", search);
  if (statusSetor) params.set("status_setor", statusSetor);
  if (dari) params.set("dari", dari);
  if (sampai) params.set("sampai", sampai);
  const response = await apiSafe.get<PenimbanganRiwayatResponse>(
    `${PENIMBANGAN}?${params}`,
  );
  if (response.error) throw new Error(response.error);
  return (
    response.data ?? {
      data: [],
      meta: { page, limit: pageSize, total: 0, total_page: 0 },
      summary: { jumlah_setoran: 0, total_nominal: 0, total_berat: 0 },
    }
  );
}

export function usePenimbanganRiwayat({
  idBankSampah,
  page,
  pageSize,
  search,
  statusSetor,
  dari,
  sampai,
}: {
  idBankSampah?: string;
  page: number;
  pageSize: number;
  search?: string;
  statusSetor?: StatusSetor;
  dari?: string;
  sampai?: string;
}) {
  const term = search?.trim() ?? "";
  const query = useQuery({
    queryKey: [
      "penimbangan",
      "riwayat",
      idBankSampah ?? "",
      page,
      pageSize,
      term,
      statusSetor ?? "all",
      dari ?? "",
      sampai ?? "",
    ],
    enabled: !!idBankSampah,
    queryFn: () =>
      fetchPenimbanganPage({
        idBankSampah: idBankSampah as string,
        page,
        pageSize,
        search: term,
        statusSetor,
        dari,
        sampai,
      }),
  });

  const meta = query.data?.meta;
  const summary: PenimbanganSummary = query.data?.summary ?? {
    jumlah_setoran: 0,
    total_nominal: 0,
    total_berat: 0,
  };
  return {
    records: query.data?.data ?? [],
    meta,
    summary,
    total: meta?.total ?? 0,
    totalPages: meta?.total_page ?? 0,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    refetch: query.refetch,
  };
}

export function usePenimbanganBelumSetor(idBankSampah?: string) {
  const query = useQuery({
    queryKey: ["penimbangan", "belum-setor", idBankSampah ?? ""],
    enabled: !!idBankSampah,
    queryFn: async (): Promise<PenimbanganRiwayatItem[]> => {
      const first = await fetchPenimbanganPage({
        idBankSampah: idBankSampah as string,
        page: 1,
        pageSize: 100,
        statusSetor: "belum",
      });
      const rest = await Promise.all(
        Array.from({ length: Math.max(first.meta.total_page - 1, 0) }, (_, i) =>
          fetchPenimbanganPage({
            idBankSampah: idBankSampah as string,
            page: i + 2,
            pageSize: 100,
            statusSetor: "belum",
          }),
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
    refetch: query.refetch,
  };
}

export function useCatatPenimbangan() {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async (
      payload: CatatPenimbanganPayload,
    ): Promise<CatatPenimbanganResult> => {
      const res = await apiSafe.post<CatatPenimbanganResponse>(
        PENIMBANGAN,
        payload,
      );
      if (res.error) throw new Error(res.error);
      if (!res.data?.result) throw new Error("Data penimbangan tidak diterima");
      return res.data.result;
    },
    onError: (err) => toast.error(err.message),
    onSuccess: () => {
      toast.success("Penimbangan berhasil disimpan.");
      // The transaction updates bank cash and creates a history row.
      queryClient.invalidateQueries({ queryKey: ["bank-sampah"] });
      queryClient.invalidateQueries({ queryKey: ["warga"] });
      queryClient.invalidateQueries({ queryKey: ["penimbangan", "riwayat"] });
    },
  });

  return mutation;
}
