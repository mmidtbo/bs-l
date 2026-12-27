import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/hooks/useAuth";
import { useBankSampahOptions } from "@/hooks/useBankSampah";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { usePengepul } from "@/hooks/usePengepul";
import {
  useAntreanIndukBsi,
  useCatatPenjualanPengepul,
  useHargaPengepulOptions,
  usePenjualanPengepulRiwayat,
} from "@/hooks/usePenjualanPengepul";
import {
  formatRupiah,
  type AntreanIndukBsiItem,
  type PenjualanPengepulResult,
  type PenjualanPengepulRiwayatItem,
} from "@/lib/types";
import {
  ChevronLeft,
  ChevronRight,
  Printer,
  Receipt,
  Scale,
  Search,
  Trash2,
} from "lucide-react";
import * as React from "react";

const RIWAYAT_PAGE_SIZE = 10;

type AggregatedItem = {
  idJenis: string;
  nama: string;
  satuan: string;
  berat: number;
  harga: number | null;
  modal: number;
};

type Receipt = {
  id: string;
  tanggal: string;
  bsiNama: string;
  pengepulNama: string;
  petugasNama: string;
  totalBerat: number;
  modal?: number;
  totalPendapatan: number;
  margin?: number;
  details: {
    idJenis: string;
    nama: string;
    satuan: string;
    berat_kg: number;
    harga_satuan: number;
    subtotal: number;
  }[];
};

function formatTanggal(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

function formatKg(kg: number): string {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(
    kg,
  );
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function receiptFromResult(
  result: PenjualanPengepulResult,
  bsiNama: string,
  pengepulNama: string,
  petugasNama: string,
  namaByJenis: Map<string, { nama: string; satuan: string }>,
  fallbackModal: number,
): Receipt {
  const totalPendapatan = Number(result.total_pendapatan);
  const modal = result.modal ?? fallbackModal;
  return {
    id: result.id,
    tanggal: result.tanggal_jual,
    bsiNama,
    pengepulNama,
    petugasNama,
    totalBerat: Number(result.total_berat),
    modal,
    totalPendapatan,
    margin: result.margin ?? round2(totalPendapatan - modal),
    details: result.details.map((detail) => ({
      idJenis: detail.id_jenis_sampah,
      nama: namaByJenis.get(detail.id_jenis_sampah)?.nama ?? "-",
      satuan: namaByJenis.get(detail.id_jenis_sampah)?.satuan ?? "kg",
      berat_kg: Number(detail.berat_kg),
      harga_satuan: Number(detail.harga_satuan),
      subtotal: Number(detail.subtotal),
    })),
  };
}

function receiptFromRiwayat(item: PenjualanPengepulRiwayatItem): Receipt {
  return {
    id: item.id,
    tanggal: item.tanggal_jual,
    bsiNama: item.bank_sampah.nama,
    pengepulNama: item.pengepul.nama,
    petugasNama: item.petugas.nama_lengkap,
    totalBerat: item.total_berat,
    totalPendapatan: item.total_pendapatan,
    details: item.details.map((detail) => ({
      idJenis: detail.id_jenis_sampah,
      nama: detail.nama_sampah,
      satuan: detail.satuan,
      berat_kg: detail.berat_kg,
      harga_satuan: detail.harga_satuan,
      subtotal: detail.subtotal,
    })),
  };
}

export function PenjualanPengepulPage() {
  const { user } = useAuth();
  const [selectedBsiId, setSelectedBsiId] = React.useState("");
  const [selectedPengepulId, setSelectedPengepulId] = React.useState("");
  const [selectedIndukIds, setSelectedIndukIds] = React.useState<string[]>([]);
  const [antreanSearch, setAntreanSearch] = React.useState("");
  const [receipt, setReceipt] = React.useState<Receipt | null>(null);
  const [showRiwayat, setShowRiwayat] = React.useState(false);
  const [riwayatSearch, setRiwayatSearch] = React.useState("");
  const [riwayatPage, setRiwayatPage] = React.useState(1);
  const debouncedRiwayatSearch = useDebouncedValue(riwayatSearch);

  const isAdmin = user?.role === "admin" || user?.isSuperUser === true;
  const isBsiPetugas = user?.role === "petugas_bsi";

  const {
    options: bankOptions,
    isLoading: bankLoading,
    loadError: bankLoadError,
    refetch: refetchBank,
  } = useBankSampahOptions();
  const {
    records: pengepulRecords,
    isLoading: pengepulLoading,
    loadError: pengepulLoadError,
    refetch: refetchPengepul,
  } = usePengepul({ page: 1, pageSize: 100 });

  const bsiOptions = React.useMemo(
    () =>
      bankOptions.filter(
        (option) =>
          option.tipe === "bsi" &&
          (isAdmin ||
            user?.role === "petugas_bsu" ||
            option.id === user?.id_bank_sampah),
      ),
    [bankOptions, isAdmin, user],
  );
  const activePengepul = React.useMemo(
    () => pengepulRecords.filter((option) => option.status === "aktif"),
    [pengepulRecords],
  );

  const effectiveBsiId = isBsiPetugas
    ? (user?.id_bank_sampah ?? "")
    : selectedBsiId;

  React.useEffect(() => {
    if (!isBsiPetugas && !selectedBsiId && bsiOptions.length === 1) {
      setSelectedBsiId(bsiOptions[0].id);
    }
  }, [isBsiPetugas, selectedBsiId, bsiOptions]);

  // Selection holds BSI lots, so it resets when the BSI changes.
  React.useEffect(() => {
    setSelectedIndukIds([]);
    setAntreanSearch("");
  }, [effectiveBsiId]);

  React.useEffect(() => {
    setRiwayatPage(1);
  }, [debouncedRiwayatSearch]);

  const {
    prices,
    isError: priceError,
    loadError: priceLoadError,
    refetch: refetchPrices,
  } = useHargaPengepulOptions(selectedPengepulId || undefined);
  const {
    records: antrean,
    isLoading: antreanLoading,
    isFetching: antreanFetching,
    isError: antreanError,
    loadError: antreanLoadError,
    refetch: refetchAntrean,
  } = useAntreanIndukBsi(effectiveBsiId || undefined);
  const {
    records: riwayatRecords,
    total: riwayatTotal,
    totalPages: riwayatTotalPages,
    isLoading: riwayatLoading,
    isFetching: riwayatFetching,
    isError: riwayatError,
    loadError: riwayatLoadError,
    refetch: refetchRiwayat,
  } = usePenjualanPengepulRiwayat({
    page: riwayatPage,
    pageSize: RIWAYAT_PAGE_SIZE,
    search: debouncedRiwayatSearch,
  });
  const catat = useCatatPenjualanPengepul();

  const selectedBsi = bsiOptions.find((option) => option.id === effectiveBsiId);
  const selectedPengepul = activePengepul.find(
    (option) => option.id === selectedPengepulId,
  );
  const priceByJenis = React.useMemo(
    () =>
      new Map(
        prices.map((row) => [row.id_jenis_sampah, Number(row.harga_pengepul)]),
      ),
    [prices],
  );
  const namaByJenis = React.useMemo(
    () =>
      new Map(
        prices.map((row) => [
          row.id_jenis_sampah,
          { nama: row.nama_sampah, satuan: row.satuan },
        ]),
      ),
    [prices],
  );

  const selectedSet = React.useMemo(
    () => new Set(selectedIndukIds),
    [selectedIndukIds],
  );
  const selectedRecords = React.useMemo(
    () => antrean.filter((item) => selectedSet.has(item.id)),
    [antrean, selectedSet],
  );
  const filteredAntrean = React.useMemo(() => {
    const term = antreanSearch.trim().toLowerCase();
    if (!term) return antrean;
    return antrean.filter((item) =>
      [
        item.bank_sampah.nama,
        item.petugas.nama_lengkap,
        ...item.details.map((detail) => detail.nama_sampah),
      ].some((value) => value.toLowerCase().includes(term)),
    );
  }, [antrean, antreanSearch]);
  const allFilteredSelected =
    filteredAntrean.length > 0 &&
    filteredAntrean.every((item) => selectedSet.has(item.id));

  const aggregatedItems = React.useMemo<AggregatedItem[]>(() => {
    const map = new Map<string, AggregatedItem>();
    for (const record of selectedRecords) {
      for (const detail of record.details) {
        const existing = map.get(detail.id_jenis_sampah);
        if (existing) {
          existing.berat = round2(existing.berat + detail.berat_kg);
          existing.modal = round2(existing.modal + detail.subtotal);
          continue;
        }
        map.set(detail.id_jenis_sampah, {
          idJenis: detail.id_jenis_sampah,
          nama: detail.nama_sampah,
          satuan: detail.satuan,
          berat: detail.berat_kg,
          harga: priceByJenis.get(detail.id_jenis_sampah) ?? null,
          modal: detail.subtotal,
        });
      }
    }
    return Array.from(map.values());
  }, [selectedRecords, priceByJenis]);
  const missingHarga = aggregatedItems.filter((item) => item.harga === null);
  const totalBerat = round2(
    aggregatedItems.reduce((sum, item) => sum + item.berat, 0),
  );
  const modal = round2(
    selectedRecords.reduce((sum, item) => sum + item.total_uang, 0),
  );
  const totalPendapatan = round2(
    aggregatedItems.reduce(
      (sum, item) => sum + item.berat * (item.harga ?? 0),
      0,
    ),
  );
  const margin = round2(totalPendapatan - modal);
  const negativeMargin =
    selectedRecords.length > 0 && missingHarga.length === 0 && margin < 0;

  const handleToggleInduk = (id: string) => {
    setSelectedIndukIds((prev) =>
      prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id],
    );
  };

  const handleToggleAllFiltered = () => {
    const ids = filteredAntrean.map((item) => item.id);
    setSelectedIndukIds((prev) => {
      const current = new Set(prev);
      if (ids.every((id) => current.has(id))) {
        ids.forEach((id) => current.delete(id));
      } else {
        ids.forEach((id) => current.add(id));
      }
      return Array.from(current);
    });
  };

  const handleRemoveInduk = (id: string) => {
    setSelectedIndukIds((prev) => prev.filter((value) => value !== id));
  };

  const handleSubmit = () => {
    if (
      !effectiveBsiId ||
      !selectedPengepulId ||
      selectedRecords.length === 0 ||
      missingHarga.length > 0 ||
      negativeMargin
    ) {
      return;
    }
    catat.mutate(
      {
        id_bank_sampah: effectiveBsiId,
        id_pengepul: selectedPengepulId,
        penjualan_ke_induk_ids: selectedRecords.map((item) => item.id),
      },
      {
        onSuccess: (result) => {
          setReceipt(
            receiptFromResult(
              result,
              selectedBsi?.nama ?? "",
              selectedPengepul?.nama ?? "",
              user?.nama_lengkap ?? "",
              namaByJenis,
              modal,
            ),
          );
          setSelectedIndukIds([]);
        },
      },
    );
  };

  const dataError =
    bankLoadError ||
    pengepulLoadError ||
    priceLoadError ||
    antreanLoadError ||
    riwayatLoadError;
  const isForbidden =
    dataError?.includes("Tidak boleh mengakses unit lain") === true;

  return (
    <div className="space-y-6">
      <div className="flex flex-col mx-4 lg:mx-6 gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Jual BSI ke Pengepul
          </h1>
          <p className="text-muted-foreground">
            Pilih setoran BSU → BSI untuk dijual ke pengepul; selisih harga
            masuk kas BSI
          </p>
        </div>
        <Button variant="outline" onClick={() => setShowRiwayat(true)}>
          <Receipt className="size-4" />
          Riwayat Penjualan
        </Button>
      </div>

      {dataError && (
        <div
          className={`mx-4 lg:mx-6 rounded-lg border p-4 flex items-center justify-between gap-3 ${
            isForbidden
              ? "border-amber-500/40 bg-amber-500/5"
              : "border-destructive/40 bg-destructive/5"
          }`}
        >
          <p
            className={`text-sm ${
              isForbidden
                ? "text-amber-700 dark:text-amber-300"
                : "text-destructive"
            }`}
          >
            {dataError}
          </p>
          {!isForbidden && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                refetchBank();
                refetchPengepul();
                refetchPrices();
                refetchAntrean();
                refetchRiwayat();
              }}
            >
              Coba Lagi
            </Button>
          )}
        </div>
      )}

      <Card className="mx-4 lg:mx-6">
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="jual-bsi">1. BSI PENJUAL</Label>
            <Select
              value={effectiveBsiId}
              onValueChange={setSelectedBsiId}
              disabled={isBsiPetugas || bankLoading || bsiOptions.length === 0}
            >
              <SelectTrigger id="jual-bsi" className="w-full">
                <SelectValue placeholder="Pilih BSI" />
              </SelectTrigger>
              <SelectContent>
                {bsiOptions.map((option) => (
                  <SelectItem key={option.id} value={option.id}>
                    {option.nama}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Saldo Kas BSI: {formatRupiah(Number(selectedBsi?.saldo_kas ?? 0))}
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="jual-pengepul">2. PENGEPUL</Label>
            <Select
              value={selectedPengepulId}
              onValueChange={setSelectedPengepulId}
              disabled={pengepulLoading || activePengepul.length === 0}
            >
              <SelectTrigger id="jual-pengepul" className="w-full">
                <SelectValue placeholder="Pilih pengepul aktif" />
              </SelectTrigger>
              <SelectContent>
                {activePengepul.map((option) => (
                  <SelectItem key={option.id} value={option.id}>
                    {option.nama}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Harga jual mengikuti harga pengepul yang dipilih.
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="mx-4 lg:mx-6 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,65fr)_minmax(0,35fr)]">
        <div className="min-w-0 space-y-3">
          {!effectiveBsiId || !selectedPengepulId ? (
            <div className="rounded-lg border p-12 text-center text-sm text-muted-foreground">
              Pilih BSI dan pengepul untuk melihat setoran yang bisa dijual.
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="font-semibold">
                  Setoran BSU → BSI Belum Dijual
                </h2>
                <div className="relative w-full sm:w-72">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input
                    placeholder="Cari BSU, petugas, atau jenis..."
                    value={antreanSearch}
                    onChange={(e) => setAntreanSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>

              {antreanLoading ? (
                <div className="space-y-2">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Skeleton key={index} className="h-12 w-full rounded-lg" />
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10">
                          <Checkbox
                            checked={allFilteredSelected}
                            onCheckedChange={handleToggleAllFiltered}
                            disabled={filteredAntrean.length === 0}
                            aria-label="Pilih semua setoran terfilter"
                          />
                        </TableHead>
                        <TableHead>Tanggal Serah</TableHead>
                        <TableHead>BSU</TableHead>
                        <TableHead className="text-right">Berat</TableHead>
                        <TableHead className="text-right">
                          Modal Setor BSI
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredAntrean.map((item: AntreanIndukBsiItem) => (
                        <TableRow
                          key={item.id}
                          data-state={selectedSet.has(item.id) && "selected"}
                        >
                          <TableCell>
                            <Checkbox
                              checked={selectedSet.has(item.id)}
                              onCheckedChange={() => handleToggleInduk(item.id)}
                              aria-label={`Pilih setoran ${item.bank_sampah.nama}`}
                            />
                          </TableCell>
                          <TableCell className="text-xs whitespace-nowrap">
                            {formatTanggal(item.tanggal_serah)}
                          </TableCell>
                          <TableCell className="font-medium">
                            <p>{item.bank_sampah.nama}</p>
                            <p className="text-xs text-muted-foreground">
                              {item.details.length} jenis ·{" "}
                              {item.petugas.nama_lengkap}
                            </p>
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            {formatKg(item.total_berat)} kg
                          </TableCell>
                          <TableCell className="text-right font-medium whitespace-nowrap">
                            {formatRupiah(item.total_uang)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
              {!antreanLoading && filteredAntrean.length === 0 && (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  {antreanError
                    ? "Gagal memuat daftar setoran."
                    : "Belum ada setoran BSU → BSI yang siap dijual ke pengepul."}
                </p>
              )}
            </>
          )}
        </div>

        <div className="lg:sticky lg:top-6 self-start">
          <Card>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2 border-b pb-3">
                <Scale className="size-5 text-primary" />
                <h2 className="font-semibold">Ringkasan Penjualan</h2>
              </div>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">BSI</span>
                  <span className="font-medium text-right">
                    {selectedBsi?.nama ?? "-"}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Pengepul</span>
                  <span className="font-medium text-right">
                    {selectedPengepul?.nama ?? "-"}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Transaksi</span>
                  <span className="font-medium">
                    {selectedRecords.length} setoran
                  </span>
                </div>
              </div>

              <div className="space-y-3 border-t pt-3">
                {selectedRecords.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    Centang setoran BSU → BSI untuk menyusun penjualan.
                  </p>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      {selectedRecords.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium">
                              {item.bank_sampah.nama}
                            </p>
                            <p className="text-muted-foreground">
                              {formatKg(item.total_berat)} kg ·{" "}
                              {formatRupiah(item.total_uang)} ·{" "}
                              {item.details.length} jenis
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-6 shrink-0 text-destructive"
                            onClick={() => handleRemoveInduk(item.id)}
                            aria-label={`Hapus setoran ${item.bank_sampah.nama}`}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      ))}
                    </div>
                    <div className="space-y-1.5 border-t pt-3 text-xs">
                      {aggregatedItems.map((item) => (
                        <div
                          key={item.idJenis}
                          className="space-y-0.5 rounded-md bg-muted/40 px-2.5 py-1.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-medium">{item.nama}</span>
                            <span className="whitespace-nowrap font-semibold">
                              {item.harga === null
                                ? "-"
                                : formatRupiah(item.berat * item.harga)}
                            </span>
                          </div>
                          <p className="text-muted-foreground">
                            {formatKg(item.berat)} {item.satuan} ×{" "}
                            {item.harga === null
                              ? "Belum ada harga pengepul"
                              : formatRupiah(item.harga)}
                          </p>
                          <p className="text-muted-foreground">
                            Modal setor: {formatRupiah(item.modal)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {missingHarga.length > 0 && (
                <p className="rounded-md border border-destructive/40 bg-destructive/5 p-2 text-xs text-destructive">
                  Harga pengepul belum tersedia untuk{" "}
                  {missingHarga.map((item) => item.nama).join(", ")}.
                </p>
              )}
              {negativeMargin && (
                <p className="rounded-md border border-destructive/40 bg-destructive/5 p-2 text-xs text-destructive">
                  Total harga pengepul lebih kecil dari modal setor BSI.
                </p>
              )}
              {priceError && (
                <p className="rounded-md border border-destructive/40 bg-destructive/5 p-2 text-xs text-destructive">
                  {priceLoadError ?? "Gagal memuat harga pengepul."}
                </p>
              )}

              <div className="space-y-2 border-t pt-3 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">
                    Status Pembayaran
                  </span>
                  <Badge variant="default">Lunas (otomatis)</Badge>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Modal Setor BSI</span>
                  <span className="font-medium">{formatRupiah(modal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Berat</span>
                  <span className="font-medium">{formatKg(totalBerat)} kg</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    Total Pendapatan
                  </span>
                  <span className="font-medium">
                    {formatRupiah(totalPendapatan)}
                  </span>
                </div>
                <div className="flex justify-between text-base">
                  <span className="font-semibold">Selisih (Margin)</span>
                  <span
                    className={`font-bold ${
                      margin < 0 ? "text-destructive" : "text-primary"
                    }`}
                  >
                    {formatRupiah(margin)}
                  </span>
                </div>
              </div>

              <Button
                type="button"
                className="w-full"
                disabled={
                  !effectiveBsiId ||
                  !selectedPengepulId ||
                  selectedRecords.length === 0 ||
                  missingHarga.length > 0 ||
                  negativeMargin ||
                  antreanFetching ||
                  priceError ||
                  antreanError ||
                  catat.isPending
                }
                onClick={handleSubmit}
              >
                {catat.isPending ? "Menyimpan..." : "Simpan Penjualan"}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog
        open={!!receipt}
        onOpenChange={(open) => !open && setReceipt(null)}
      >
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <div id="struk-penjualan-pengepul" className="space-y-3 min-w-0">
            <DialogHeader>
              <DialogTitle>Bukti Jual ke Pengepul</DialogTitle>
            </DialogHeader>
            <div className="space-y-1 text-xs">
              <div className="flex justify-between gap-2">
                <span className="shrink-0 text-muted-foreground">
                  No. Penjualan
                </span>
                <span className="font-mono font-medium text-right break-all">
                  {receipt?.id}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="shrink-0 text-muted-foreground">
                  Tanggal Jual
                </span>
                <span className="text-right">
                  {receipt ? formatTanggal(receipt.tanggal) : "-"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="shrink-0 text-muted-foreground">BSI</span>
                <span className="font-medium text-right break-words">
                  {receipt?.bsiNama || "-"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="shrink-0 text-muted-foreground">Pengepul</span>
                <span className="font-medium text-right break-words">
                  {receipt?.pengepulNama || "-"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="shrink-0 text-muted-foreground">Petugas</span>
                <span className="text-right break-words">
                  {receipt?.petugasNama || "-"}
                </span>
              </div>
            </div>
            <div className="space-y-1.5 border-y border-dashed py-3 text-xs">
              {receipt?.details.map((item) => (
                <div key={item.idJenis} className="space-y-0.5">
                  <div className="flex justify-between gap-2">
                    <span className="font-medium">{item.nama}</span>
                    <span>{formatRupiah(item.subtotal)}</span>
                  </div>
                  <p className="text-muted-foreground">
                    {formatKg(item.berat_kg)} {item.satuan} ×{" "}
                    {formatRupiah(item.harga_satuan)}
                  </p>
                </div>
              ))}
            </div>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total Berat</span>
                <span>{receipt ? formatKg(receipt.totalBerat) : 0} kg</span>
              </div>
              {receipt?.modal !== undefined && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Modal Setor BSI</span>
                  <span>{formatRupiah(receipt.modal)}</span>
                </div>
              )}
              <div className="flex justify-between font-medium">
                <span>Total Pendapatan</span>
                <span>{formatRupiah(receipt?.totalPendapatan)}</span>
              </div>
              {receipt?.margin !== undefined && (
                <div className="flex justify-between font-bold">
                  <span>Selisih (Margin)</span>
                  <span>{formatRupiah(receipt.margin)}</span>
                </div>
              )}
            </div>
          </div>
          <DialogFooter className="print:hidden flex-wrap gap-2 sm:justify-end">
            <Button
              variant="outline"
              onClick={() => {
                const target = "struk-penjualan-pengepul";
                document.body.dataset.printTarget = target;
                const cleanup = () => {
                  if (document.body.dataset.printTarget === target) {
                    delete document.body.dataset.printTarget;
                  }
                  window.removeEventListener("afterprint", cleanup);
                };
                window.addEventListener("afterprint", cleanup);
                window.print();
              }}
              className="flex-1 sm:flex-none"
            >
              <Printer className="size-4" />
              Cetak Struk
            </Button>
            <Button
              onClick={() => setReceipt(null)}
              className="w-full sm:w-auto"
            >
              Transaksi Baru
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showRiwayat} onOpenChange={setShowRiwayat}>
        <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Riwayat Jual ke Pengepul</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                placeholder="Cari BSI, pengepul, petugas, atau jenis sampah..."
                value={riwayatSearch}
                onChange={(e) => setRiwayatSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <span className="text-xs text-muted-foreground whitespace-nowrap">
              {riwayatTotal} penjualan
            </span>
          </div>

          <div className="rounded-lg border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tanggal Jual</TableHead>
                  <TableHead>BSI</TableHead>
                  <TableHead>Pengepul</TableHead>
                  <TableHead className="text-right">Berat</TableHead>
                  <TableHead className="text-right">Pendapatan</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {riwayatLoading
                  ? Array.from({ length: 5 }).map((_, index) => (
                      <TableRow key={index}>
                        <TableCell colSpan={6}>
                          <Skeleton className="h-8 w-full" />
                        </TableCell>
                      </TableRow>
                    ))
                  : riwayatRecords.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="text-xs whitespace-nowrap">
                          {formatTanggal(item.tanggal_jual)}
                        </TableCell>
                        <TableCell className="font-medium">
                          {item.bank_sampah.nama}
                        </TableCell>
                        <TableCell>{item.pengepul.nama}</TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          {formatKg(item.total_berat)} kg
                        </TableCell>
                        <TableCell className="text-right font-medium whitespace-nowrap">
                          {formatRupiah(item.total_pendapatan)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setReceipt(receiptFromRiwayat(item));
                              setShowRiwayat(false);
                            }}
                          >
                            Struk
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
              </TableBody>
            </Table>
          </div>

          {!riwayatLoading && (riwayatError || riwayatRecords.length === 0) && (
            <div className="py-6 text-center text-sm text-muted-foreground">
              {riwayatError ? (
                <>
                  <p className="text-destructive">
                    {riwayatLoadError ?? "Gagal memuat riwayat penjualan."}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-2"
                    onClick={() => refetchRiwayat()}
                  >
                    Coba Lagi
                  </Button>
                </>
              ) : (
                "Belum ada penjualan ke pengepul."
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              Halaman {riwayatPage} dari {Math.max(riwayatTotalPages, 1)}
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={riwayatPage <= 1 || riwayatLoading || riwayatFetching}
                onClick={() => setRiwayatPage((prev) => prev - 1)}
              >
                <ChevronLeft className="size-4" />
                Sebelumnya
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={
                  riwayatPage >= riwayatTotalPages ||
                  riwayatLoading ||
                  riwayatFetching
                }
                onClick={() => setRiwayatPage((prev) => prev + 1)}
              >
                Berikutnya
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
