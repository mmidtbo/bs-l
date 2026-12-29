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
import { usePenimbanganBelumSetor } from "@/hooks/usePenimbangan";
import {
  useCatatPenjualanInduk,
  useHargaBsiOptions,
  usePenjualanIndukRiwayat,
} from "@/hooks/usePenjualanInduk";
import {
  formatRupiah,
  type PenjualanIndukRiwayatItem,
  type PenimbanganRiwayatItem,
  type StatusBayar,
} from "@/lib/types";
import {
  ChevronLeft,
  ChevronRight,
  Printer,
  Receipt,
  Scale,
  Search,
  Trash2,
  X,
} from "lucide-react";
import * as React from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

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
  bsuNama: string;
  bsiNama: string;
  petugasNama: string;
  statusBayar: StatusBayar;
  totalBerat: number;
  modal?: number;
  totalUang: number;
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

function estimateNilai(
  item: PenimbanganRiwayatItem,
  priceByJenis: Map<string, number>,
): number | null {
  let total = 0;
  for (const detail of item.details) {
    const harga = priceByJenis.get(detail.id_jenis_sampah);
    if (harga === undefined) return null;
    total += detail.berat_kg * harga;
  }
  return round2(total);
}

function receiptFromRiwayat(
  item: PenjualanIndukRiwayatItem,
  bsiNama: string,
): Receipt {
  return {
    id: item.id,
    tanggal: item.tanggal_serah,
    bsuNama: item.bank_sampah.nama,
    bsiNama,
    petugasNama: item.petugas.nama_lengkap,
    statusBayar: item.status_bayar,
    totalBerat: item.total_berat,
    totalUang: item.total_uang,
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

export function PenjualanIndukPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  // A petugas tied to one BSU may only setor on behalf of its own unit.
  const lockedBsuId =
    user?.role === "petugas_bsu" && user.id_bank_sampah
      ? user.id_bank_sampah
      : "";
  const [selectedBsuId, setSelectedBsuId] = React.useState("");
  const [selectedBsiId, setSelectedBsiId] = React.useState("");
  const [antreanSearch, setAntreanSearch] = React.useState("");
  const [selectedPenimbanganIds, setSelectedPenimbanganIds] = React.useState<
    string[]
  >([]);
  const [receipt, setReceipt] = React.useState<Receipt | null>(null);
  const [showRiwayat, setShowRiwayat] = React.useState(false);
  const [riwayatSearch, setRiwayatSearch] = React.useState("");
  const [riwayatStatus, setRiwayatStatus] = React.useState<"all" | StatusBayar>(
    "all",
  );
  const [riwayatPage, setRiwayatPage] = React.useState(1);
  const debouncedRiwayatSearch = useDebouncedValue(riwayatSearch);

  const {
    options: bankOptions,
    isLoading: bankLoading,
    isError: bankError,
    refetch: refetchBank,
  } = useBankSampahOptions();
  const {
    prices,
    isLoading: priceLoading,
    isError: priceError,
    refetch: refetchPrices,
  } = useHargaBsiOptions(selectedBsiId || undefined);
  const {
    records: antrean,
    isLoading: antreanLoading,
    isFetching: antreanFetching,
    isError: antreanError,
    refetch: refetchAntrean,
  } = usePenimbanganBelumSetor(selectedBsuId || undefined);
  const {
    records: riwayatRecords,
    total: riwayatTotal,
    totalPages: riwayatTotalPages,
    isLoading: riwayatLoading,
    isFetching: riwayatFetching,
    isError: riwayatError,
    refetch: refetchRiwayat,
  } = usePenjualanIndukRiwayat({
    idBankSampah: lockedBsuId || undefined,
    page: riwayatPage,
    pageSize: RIWAYAT_PAGE_SIZE,
    search: debouncedRiwayatSearch,
    statusBayar: riwayatStatus === "all" ? undefined : riwayatStatus,
  });
  const catat = useCatatPenjualanInduk();

  const bsuOptions = React.useMemo(
    () => bankOptions.filter((option) => option.tipe === "bsu"),
    [bankOptions],
  );
  const bsiOptions = React.useMemo(
    () => bankOptions.filter((option) => option.tipe === "bsi"),
    [bankOptions],
  );
  const selectedBsu = bsuOptions.find((option) => option.id === selectedBsuId);
  const selectedBsi = bsiOptions.find((option) => option.id === selectedBsiId);

  React.useEffect(() => {
    if (lockedBsuId) setSelectedBsuId(lockedBsuId);
  }, [lockedBsuId]);

  // A single BSI unit is selected automatically so petugas only pick the sender.
  React.useEffect(() => {
    if (!selectedBsiId && bsiOptions.length === 1) {
      setSelectedBsiId(bsiOptions[0].id);
    }
  }, [selectedBsiId, bsiOptions]);

  // Selection belongs to one BSU, so switching units must clear it.
  React.useEffect(() => {
    setSelectedPenimbanganIds([]);
    setAntreanSearch("");
  }, [selectedBsuId, selectedBsiId]);

  React.useEffect(() => {
    setRiwayatPage(1);
  }, [debouncedRiwayatSearch, riwayatStatus]);

  // Falling off the last page after filtering would show an empty history.
  React.useEffect(() => {
    if (riwayatTotalPages > 0 && riwayatPage > riwayatTotalPages) {
      setRiwayatPage(riwayatTotalPages);
    }
  }, [riwayatTotalPages, riwayatPage]);

  const priceByJenis = React.useMemo(
    () =>
      new Map(
        prices
          .filter(
            (price) =>
              price.bank_sampah_id === selectedBsiId &&
              price.harga_bsi !== null &&
              price.harga_bsi !== undefined,
          )
          .map((price) => [price.id, Number(price.harga_bsi)]),
      ),
    [prices, selectedBsiId],
  );

  const selectedSet = React.useMemo(
    () => new Set(selectedPenimbanganIds),
    [selectedPenimbanganIds],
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
        item.warga.nama_lengkap ?? "",
        item.warga.kontak ?? "",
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
  // Modal = harga setor warga (detail_timbangan.subtotal) dari penimbangan terpilih.
  const modal = round2(
    aggregatedItems.reduce((sum, item) => sum + item.modal, 0),
  );
  const totalUang = round2(
    aggregatedItems.reduce(
      (sum, item) => sum + item.berat * (item.harga ?? 0),
      0,
    ),
  );
  // Margin masuk saldo_kas BSU (sama seperti perhitungan di backend).
  const margin = round2(totalUang - modal);
  const negativeMargin =
    selectedRecords.length > 0 && missingHarga.length === 0 && margin < 0;

  const handleSelectBsu = (id: string) => setSelectedBsuId(id);
  const handleSelectBsi = (id: string) => setSelectedBsiId(id);

  const handleTogglePenimbangan = (id: string) => {
    setSelectedPenimbanganIds((prev) =>
      prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id],
    );
  };

  const handleToggleAllFiltered = () => {
    const ids = filteredAntrean.map((item) => item.id);
    setSelectedPenimbanganIds((prev) => {
      const current = new Set(prev);
      if (ids.every((id) => current.has(id))) {
        ids.forEach((id) => current.delete(id));
      } else {
        ids.forEach((id) => current.add(id));
      }
      return Array.from(current);
    });
  };

  const handleRemovePenimbangan = (id: string) => {
    setSelectedPenimbanganIds((prev) => prev.filter((value) => value !== id));
  };

  const handleSubmitSetoran = () => {
    if (!selectedBsuId || !selectedBsiId || selectedRecords.length === 0) {
      return;
    }
    if (missingHarga.length > 0) {
      toast.error(
        `Harga BSI belum tersedia untuk: ${missingHarga.map((item) => item.nama).join(", ")}.`,
      );
      return;
    }
    if (negativeMargin) {
      toast.error("Total harga BSI lebih kecil dari modal setor warga.");
      return;
    }

    // The backend reads items for detail rows and penimbangan_ids to mark deposits as sent.
    catat.mutate(
      {
        id_bank_sampah: selectedBsuId,
        id_bank_sampah_bsi: selectedBsiId,
        penimbangan_ids: selectedRecords.map((item) => item.id),
        items: aggregatedItems.map((item) => ({
          id_jenis_sampah: item.idJenis,
          kg: item.berat,
        })),
      },
      {
        onSuccess: (result) => {
          setReceipt({
            id: result.id,
            tanggal: result.tanggal_serah,
            bsuNama: selectedBsu?.nama ?? "",
            bsiNama: selectedBsi?.nama ?? "",
            petugasNama: user?.nama_lengkap ?? "",
            statusBayar: result.status_bayar,
            totalBerat: Number(result.total_berat),
            modal,
            totalUang: Number(result.total_uang),
            margin,
            details: result.details.map((detail) => {
              const meta = aggregatedItems.find(
                (item) => item.idJenis === detail.id_jenis_sampah,
              );
              return {
                idJenis: detail.id_jenis_sampah,
                nama: meta?.nama ?? "-",
                satuan: meta?.satuan ?? "kg",
                berat_kg: Number(detail.berat_kg),
                harga_satuan: Number(detail.harga_satuan),
                subtotal: Number(detail.subtotal),
              };
            }),
          });
          setSelectedPenimbanganIds([]);
        },
      },
    );
  };

  const handleOpenReceipt = (item: PenjualanIndukRiwayatItem) => {
    setReceipt(receiptFromRiwayat(item, selectedBsi?.nama ?? ""));
    setShowRiwayat(false);
  };

  // Keep the receipt usable after switching to the next sender.
  const handleTransaksiBaru = () => {
    setReceipt(null);
    setSelectedPenimbanganIds([]);
  };

  const handleLihatRiwayatWarga = () => {
    const params = new URLSearchParams({ tab: "warga-bsu" });
    if (selectedBsuId) params.set("id_bank_sampah", selectedBsuId);
    navigate(`/history?${params}`);
  };

  const handlePrintStruk = () => {
    const target = "struk-penjualan-induk";
    document.body.dataset.printTarget = target;
    const cleanup = () => {
      if (document.body.dataset.printTarget === target) {
        delete document.body.dataset.printTarget;
      }
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
  };

  const handleRetryData = () => {
    refetchBank();
    refetchPrices();
    refetchAntrean();
  };

  const dataError = bankError || priceError || antreanError;
  const optionsReady = !!selectedBsuId && !!selectedBsiId;

  return (
    <div className="space-y-6">
      <div className="flex flex-col mx-4 lg:mx-6 gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Setor BSU ke BSI
          </h1>
          <p className="text-muted-foreground">
            Catat penyerahan terkumpul sampah dari BSU ke Bank Sampah Induk
          </p>
        </div>
        <Button variant="outline" onClick={() => setShowRiwayat(true)}>
          <Receipt className="size-4" />
          Riwayat Setoran BSI
        </Button>
      </div>

      {dataError && (
        <div className="mx-4 lg:mx-6 rounded-lg border border-destructive/40 bg-destructive/5 p-4 flex items-center justify-between gap-3">
          <p className="text-sm text-destructive">
            Sebagian data gagal dimuat. Periksa koneksi lalu coba lagi.
          </p>
          <Button variant="outline" size="sm" onClick={handleRetryData}>
            Coba Lagi
          </Button>
        </div>
      )}

      <Card className="mx-4 lg:mx-6">
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="setoran-bsu">1. BSU PENGIRIM</Label>
            <Select
              value={selectedBsuId}
              onValueChange={handleSelectBsu}
              disabled={
                !!lockedBsuId || bankLoading || bsuOptions.length === 0
              }
            >
              <SelectTrigger id="setoran-bsu" className="w-full">
                <SelectValue placeholder="Pilih BSU pengirim" />
              </SelectTrigger>
              <SelectContent>
                {bsuOptions.map((option) => (
                  <SelectItem key={option.id} value={option.id}>
                    {option.nama}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                {lockedBsuId
                  ? "Terkunci ke BSU akun petugas ini. "
                  : ""}
                Saldo Kas BSU:{" "}
                {formatRupiah(Number(selectedBsu?.saldo_kas ?? 0))}
              </p>
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0 text-xs"
                disabled={!selectedBsuId}
                onClick={handleLihatRiwayatWarga}
              >
                Lihat Setoran Warga
              </Button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="setoran-bsi">2. BSI</Label>
            <Select
              value={selectedBsiId}
              onValueChange={handleSelectBsi}
              disabled={bankLoading || bsiOptions.length === 0}
            >
              <SelectTrigger id="setoran-bsi" className="w-full">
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
              {bsiOptions.length === 1
                ? "Otomatis dipilih karena hanya ada satu BSI."
                : "Harga beli BSI mengikuti unit yang dipilih."}
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="mx-4 lg:mx-6 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,65fr)_minmax(0,35fr)]">
        <div className="space-y-4 min-w-0">
          <Card>
            <CardContent className="space-y-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input
                    placeholder="Cari warga, petugas, atau jenis sampah..."
                    value={antreanSearch}
                    onChange={(e) => setAntreanSearch(e.target.value)}
                    className="pl-9 pr-9"
                    disabled={!selectedBsuId}
                  />
                  {antreanSearch && (
                    <button
                      type="button"
                      onClick={() => setAntreanSearch("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label="Hapus pencarian"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2 whitespace-nowrap">
                  <span className="text-xs text-muted-foreground">
                    {filteredAntrean.length} siap setor
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!optionsReady || filteredAntrean.length === 0}
                    onClick={handleToggleAllFiltered}
                  >
                    {allFilteredSelected ? "Bersihkan" : "Pilih Semua"}
                  </Button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Pilih transaksi warga yang belum disetor. Seluruh berat
                timbangan dikirim ke BSI sesuai harga beli BSI yang dipilih.
              </p>
            </CardContent>
          </Card>

          {!selectedBsuId ? (
            <div className="rounded-lg border p-12 text-center text-sm text-muted-foreground">
              Pilih BSU pengirim untuk melihat antrean setoran warga.
            </div>
          ) : antreanLoading || priceLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-16 w-full rounded-lg" />
              ))}
            </div>
          ) : filteredAntrean.length === 0 ? (
            <div className="rounded-lg border p-12 text-center text-sm text-muted-foreground">
              {antreanSearch
                ? "Tidak ada transaksi yang cocok dengan pencarian."
                : "Belum ada setoran warga yang menunggu dikirim ke BSI untuk BSU ini."}
            </div>
          ) : (
            <div className="rounded-lg border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10" />
                    <TableHead>Tanggal</TableHead>
                    <TableHead>Warga</TableHead>
                    <TableHead>Detail Timbangan</TableHead>
                    <TableHead className="text-right">Berat</TableHead>
                    <TableHead className="text-right">Estimasi BSI</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAntrean.map((item) => {
                    const checked = selectedSet.has(item.id);
                    const estimate = estimateNilai(item, priceByJenis);
                    return (
                      <TableRow
                        key={item.id}
                        className={`cursor-pointer ${checked ? "bg-accent/40" : ""}`}
                        onClick={() => handleTogglePenimbangan(item.id)}
                      >
                        <TableCell
                          onClick={(e) => e.stopPropagation()}
                          className="align-top"
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={() =>
                              handleTogglePenimbangan(item.id)
                            }
                            aria-label={`Pilih setoran ${item.warga.nama_lengkap || "-"}`}
                          />
                        </TableCell>
                        <TableCell className="text-xs whitespace-nowrap align-top">
                          {formatTanggal(item.tanggal)}
                        </TableCell>
                        <TableCell className="align-top">
                          <p className="font-medium">
                            {item.warga.nama_lengkap || "-"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {item.petugas.nama_lengkap}
                          </p>
                        </TableCell>
                        <TableCell className="text-xs">
                          <ul className="space-y-0.5">
                            {item.details.map((detail, index) => (
                              <li key={`${item.id}-${index}`}>
                                {detail.nama_sampah}:{" "}
                                {formatKg(detail.berat_kg)} {detail.satuan}
                              </li>
                            ))}
                          </ul>
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap align-top">
                          {formatKg(item.total_berat)} kg
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap align-top">
                          {estimate === null ? (
                            <span className="text-xs text-destructive">
                              Harga belum ada
                            </span>
                          ) : selectedBsiId ? (
                            formatRupiah(estimate)
                          ) : (
                            "-"
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </div>

        <div className="lg:sticky lg:top-6 self-start">
          <Card>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2 border-b pb-3">
                <Scale className="size-5 text-primary" />
                <h2 className="font-semibold">Ringkasan Setoran</h2>
              </div>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">BSU</span>
                  <span className="font-medium text-right">
                    {selectedBsu?.nama ?? "-"}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">BSI</span>
                  <span className="font-medium text-right">
                    {selectedBsi?.nama ?? "-"}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Transaksi</span>
                  <span className="font-medium">
                    {selectedRecords.length} penimbangan
                  </span>
                </div>
              </div>

              <div className="space-y-3 border-t pt-3">
                {selectedRecords.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    Centang penimbangan warga untuk menyusun setoran.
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
                              {item.warga.nama_lengkap || "-"}
                            </p>
                            <p className="text-muted-foreground">
                              {formatKg(item.total_berat)} kg ·{" "}
                              {item.details.length} jenis
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-6 shrink-0 text-destructive"
                            onClick={() => handleRemovePenimbangan(item.id)}
                            aria-label={`Hapus setoran ${item.warga.nama_lengkap || "-"}`}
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
                              ? "Belum ada harga BSI"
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
                  Harga BSI belum tersedia untuk{" "}
                  {missingHarga.map((item) => item.nama).join(", ")}.
                </p>
              )}
              {negativeMargin && (
                <p className="rounded-md border border-destructive/40 bg-destructive/5 p-2 text-xs text-destructive">
                  Total harga BSI lebih kecil dari modal setor warga.
                </p>
              )}
              {priceError && (
                <p className="rounded-md border border-destructive/40 bg-destructive/5 p-2 text-xs text-destructive">
                  Gagal memuat harga BSI.
                </p>
              )}

              <div className="space-y-2 border-t pt-3 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Status Bayar</span>
                  <Badge variant="default">Lunas (otomatis)</Badge>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">
                    Modal Setor Warga
                  </span>
                  <span className="font-medium">{formatRupiah(modal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Berat</span>
                  <span className="font-medium">{formatKg(totalBerat)} kg</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Uang</span>
                  <span className="font-medium">{formatRupiah(totalUang)}</span>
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
                  !optionsReady ||
                  selectedRecords.length === 0 ||
                  missingHarga.length > 0 ||
                  negativeMargin ||
                  priceError ||
                  antreanFetching ||
                  catat.isPending
                }
                onClick={handleSubmitSetoran}
              >
                {catat.isPending ? "Menyimpan..." : "Simpan Setoran ke BSI"}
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
          <div id="struk-penjualan-induk" className="space-y-3 min-w-0">
            <DialogHeader>
              <DialogTitle>Bukti Setor ke BSI</DialogTitle>
            </DialogHeader>
            <div className="space-y-1 text-xs">
              <div className="flex justify-between gap-2">
                <span className="shrink-0 text-muted-foreground">
                  No. Setoran
                </span>
                <span className="font-mono font-medium text-right break-all">
                  {receipt?.id}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="shrink-0 text-muted-foreground">
                  Tanggal Serah
                </span>
                <span className="text-right">
                  {receipt ? formatTanggal(receipt.tanggal) : "-"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="shrink-0 text-muted-foreground">
                  BSU Pengirim
                </span>
                <span className="font-medium text-right break-words">
                  {receipt?.bsuNama || "-"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="shrink-0 text-muted-foreground">
                  BSI Penerima
                </span>
                <span className="font-medium text-right break-words">
                  {receipt?.bsiNama || "-"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="shrink-0 text-muted-foreground">Petugas</span>
                <span className="text-right break-words">
                  {receipt?.petugasNama || "-"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="shrink-0 text-muted-foreground">
                  Status Bayar
                </span>
                <span className="text-right font-medium">
                  {receipt?.statusBayar === "lunas" ? "Lunas" : "Tempo"}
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
                  <span className="text-muted-foreground">
                    Modal Setor Warga
                  </span>
                  <span>{formatRupiah(receipt.modal)}</span>
                </div>
              )}
              <div className="flex justify-between font-medium">
                <span>Total Uang</span>
                <span>{formatRupiah(receipt?.totalUang)}</span>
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
              onClick={handlePrintStruk}
              className="flex-1 sm:flex-none"
            >
              <Printer className="size-4" />
              Cetak Struk
            </Button>
            <Button onClick={handleTransaksiBaru} className="w-full sm:w-auto">
              Transaksi Baru
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showRiwayat} onOpenChange={setShowRiwayat}>
        <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Riwayat Setoran BSI</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                placeholder="Cari BSU, petugas, atau jenis sampah..."
                value={riwayatSearch}
                onChange={(e) => setRiwayatSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="flex items-center gap-2">
              <Select
                value={riwayatStatus}
                onValueChange={(value) =>
                  setRiwayatStatus(value as "all" | StatusBayar)
                }
              >
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Status</SelectItem>
                  <SelectItem value="belum">Tempo</SelectItem>
                  <SelectItem value="lunas">Lunas</SelectItem>
                </SelectContent>
              </Select>
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                {riwayatTotal} setoran
              </span>
            </div>
          </div>

          <div className="rounded-lg border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tanggal Serah</TableHead>
                  <TableHead>BSU Pengirim</TableHead>
                  <TableHead className="text-right">Berat</TableHead>
                  <TableHead className="text-right">Total Uang</TableHead>
                  <TableHead>Status</TableHead>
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
                          {formatTanggal(item.tanggal_serah)}
                        </TableCell>
                        <TableCell>
                          <p className="font-medium">{item.bank_sampah.nama}</p>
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
                        <TableCell>
                          <Badge
                            variant={
                              item.status_bayar === "lunas"
                                ? "default"
                                : "secondary"
                            }
                          >
                            {item.status_bayar === "lunas" ? "Lunas" : "Tempo"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenReceipt(item)}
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
                    Gagal memuat riwayat setoran.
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
                "Belum ada setoran ke BSI."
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
