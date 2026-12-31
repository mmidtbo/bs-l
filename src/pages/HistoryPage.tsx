import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { useBankSampahOptions } from "@/hooks/useBankSampah";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { usePengepul } from "@/hooks/usePengepul";
import { usePenimbanganRiwayat } from "@/hooks/usePenimbangan";
import { usePenjualanIndukRiwayat } from "@/hooks/usePenjualanInduk";
import { usePenjualanPengepulRiwayat } from "@/hooks/usePenjualanPengepul";
import { formatRupiah, type StatusSetor } from "@/lib/types";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  History,
  Search,
  X,
} from "lucide-react";
import * as React from "react";
import { useSearchParams } from "react-router-dom";

const PAGE_SIZE = 10;
const ALL_BSU = "all";
const ALL_BSI = "all";
const ALL_PENGEPUL = "all";

type TabKey = "warga-bsu" | "bsu-bsi" | "bsi-pengepul";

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

export function HistoryPage() {
  const { user } = useAuth();
  const isBsiPetugas = user?.role === "petugas_bsi";
  const isBsuPetugas = user?.role === "petugas_bsu";
  const canViewWargaBsuTab = !isBsiPetugas;
  const canViewBsiPengepulTab = !isBsuPetugas;
  const allowedTabs = React.useMemo(() => {
    const tabs: TabKey[] = [];
    if (canViewWargaBsuTab) tabs.push("warga-bsu");
    tabs.push("bsu-bsi");
    if (canViewBsiPengepulTab) tabs.push("bsi-pengepul");
    return tabs;
  }, [canViewWargaBsuTab, canViewBsiPengepulTab]);
  const defaultTab: TabKey = canViewWargaBsuTab ? "warga-bsu" : "bsu-bsi";
  const resolveTab = React.useCallback(
    (value: string | null): TabKey =>
      value && allowedTabs.includes(value as TabKey)
        ? (value as TabKey)
        : defaultTab,
    [allowedTabs, defaultTab],
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const initialBsu = searchParams.get("id_bank_sampah") ?? "";
  const [tab, setTab] = React.useState<TabKey>(() =>
    resolveTab(searchParams.get("tab")),
  );

  React.useEffect(() => {
    if (!allowedTabs.includes(tab)) setTab(resolveTab(tab));
  }, [allowedTabs, tab, resolveTab]);
  const [wargaBsuId, setWargaBsuId] = React.useState(initialBsu);
  const [wargaStatus, setWargaStatus] = React.useState<"all" | StatusSetor>(
    "belum",
  );
  const [indukBsuId, setIndukBsuId] = React.useState(
    isBsuPetugas ? (user?.id_bank_sampah ?? "") : ALL_BSU,
  );
  const [wargaSearch, setWargaSearch] = React.useState("");
  const [indukSearch, setIndukSearch] = React.useState("");
  const [pengepulBsiId, setPengepulBsiId] = React.useState(
    isBsiPetugas ? (user?.id_bank_sampah ?? "") : ALL_BSI,
  );
  const [pengepulId, setPengepulId] = React.useState(ALL_PENGEPUL);
  const [pengepulSearch, setPengepulSearch] = React.useState("");
  const [wargaPage, setWargaPage] = React.useState(1);
  const [indukPage, setIndukPage] = React.useState(1);
  const [pengepulPage, setPengepulPage] = React.useState(1);
  const [expandedWargaId, setExpandedWargaId] = React.useState<string | null>(
    null,
  );
  const [expandedIndukId, setExpandedIndukId] = React.useState<string | null>(
    null,
  );
  const [expandedPengepulId, setExpandedPengepulId] = React.useState<
    string | null
  >(null);
  const [highlightIndukId, setHighlightIndukId] = React.useState<string | null>(
    null,
  );
  const debouncedWargaSearch = useDebouncedValue(wargaSearch);
  const debouncedIndukSearch = useDebouncedValue(indukSearch);
  const debouncedPengepulSearch = useDebouncedValue(pengepulSearch);

  const {
    options: bankOptions,
    isLoading: bankLoading,
    isError: bankError,
  } = useBankSampahOptions();
  const bsuOptions = React.useMemo(
    () => bankOptions.filter((option) => option.tipe === "bsu"),
    [bankOptions],
  );
  const bsiOptions = React.useMemo(
    () => bankOptions.filter((option) => option.tipe === "bsi"),
    [bankOptions],
  );

  // Warga -> BSU history requires a BSU, so fall back to the logged-in unit or the first one.
  React.useEffect(() => {
    if (!canViewWargaBsuTab || wargaBsuId || bsuOptions.length === 0) return;
    const own = bsuOptions.find((option) => option.id === user?.id_bank_sampah);
    setWargaBsuId(own?.id ?? bsuOptions[0].id);
  }, [canViewWargaBsuTab, wargaBsuId, bsuOptions, user?.id_bank_sampah]);

  React.useEffect(() => {
    if (!isBsuPetugas || indukBsuId || bsuOptions.length === 0) return;
    const own = bsuOptions.find((option) => option.id === user?.id_bank_sampah);
    setIndukBsuId(own?.id ?? bsuOptions[0].id);
  }, [isBsuPetugas, indukBsuId, bsuOptions, user?.id_bank_sampah]);

  React.useEffect(() => {
    setWargaPage(1);
    setExpandedWargaId(null);
  }, [wargaBsuId, wargaStatus, debouncedWargaSearch]);

  React.useEffect(() => {
    setIndukPage(1);
    setExpandedIndukId(null);
  }, [indukBsuId, debouncedIndukSearch]);

  React.useEffect(() => {
    setPengepulPage(1);
    setExpandedPengepulId(null);
  }, [pengepulBsiId, pengepulId, debouncedPengepulSearch]);

  const {
    records: wargaRecords,
    total: wargaTotal,
    totalPages: wargaTotalPages,
    isLoading: wargaLoading,
    isFetching: wargaFetching,
    isError: wargaError,
    refetch: refetchWarga,
  } = usePenimbanganRiwayat({
    idBankSampah: canViewWargaBsuTab ? wargaBsuId || undefined : undefined,
    page: wargaPage,
    pageSize: PAGE_SIZE,
    search: debouncedWargaSearch,
    statusSetor: wargaStatus === "all" ? undefined : wargaStatus,
  });

  const {
    records: indukRecords,
    total: indukTotal,
    totalPages: indukTotalPages,
    isLoading: indukLoading,
    isFetching: indukFetching,
    isError: indukError,
    refetch: refetchInduk,
  } = usePenjualanIndukRiwayat({
    idBankSampah:
      indukBsuId === ALL_BSU || !indukBsuId ? undefined : indukBsuId,
    page: indukPage,
    pageSize: PAGE_SIZE,
    search: debouncedIndukSearch,
  });

  const {
    records: pengepulOptions,
    isLoading: pengepulOptionsLoading,
    isError: pengepulOptionsError,
    refetch: refetchPengepulOptions,
  } = usePengepul({ page: 1, pageSize: 100, enabled: canViewBsiPengepulTab });
  const {
    records: pengepulRecords,
    total: pengepulTotal,
    totalPages: pengepulTotalPages,
    isLoading: pengepulLoading,
    isFetching: pengepulFetching,
    isError: pengepulError,
    loadError: pengepulLoadError,
    refetch: refetchPengepul,
  } = usePenjualanPengepulRiwayat({
    idBankSampah: pengepulBsiId === ALL_BSI ? undefined : pengepulBsiId,
    idPengepul: pengepulId === ALL_PENGEPUL ? undefined : pengepulId,
    page: pengepulPage,
    pageSize: PAGE_SIZE,
    search: debouncedPengepulSearch,
    enabled: canViewBsiPengepulTab,
  });

  // Dropping onto an out-of-range page after filtering would render an empty table.
  React.useEffect(() => {
    if (wargaTotalPages > 0 && wargaPage > wargaTotalPages) {
      setWargaPage(wargaTotalPages);
    }
  }, [wargaTotalPages, wargaPage]);

  React.useEffect(() => {
    if (indukTotalPages > 0 && indukPage > indukTotalPages) {
      setIndukPage(indukTotalPages);
    }
  }, [indukTotalPages, indukPage]);

  React.useEffect(() => {
    if (pengepulTotalPages > 0 && pengepulPage > pengepulTotalPages) {
      setPengepulPage(pengepulTotalPages);
    }
  }, [pengepulTotalPages, pengepulPage]);

  const handleTabChange = (value: string) => {
    const next = resolveTab(value);
    setTab(next);
    setSearchParams(
      (prev) => {
        prev.set("tab", next);
        return prev;
      },
      { replace: true },
    );
  };

  const handleSelectWargaBsu = (id: string) => setWargaBsuId(id);
  const handleSelectIndukBsu = (id: string) => {
    setIndukBsuId(id);
    setHighlightIndukId(null);
  };
  const handleChangeIndukSearch = (value: string) => {
    setIndukSearch(value);
    setHighlightIndukId(null);
  };
  const handleToggleWargaDetail = (id: string) =>
    setExpandedWargaId((prev) => (prev === id ? null : id));
  const handleToggleIndukDetail = (id: string) =>
    setExpandedIndukId((prev) => (prev === id ? null : id));
  const handleTogglePengepulDetail = (id: string) =>
    setExpandedPengepulId((prev) => (prev === id ? null : id));
  // Linking a sent deposit to its BSI setoran lets petugas verify the exact handoff.
  const handleLihatSetoranBsi = (idBankSampah: string, idPenjualan: string) => {
    setIndukBsuId(idBankSampah);
    setIndukSearch("");
    setIndukPage(1);
    setExpandedIndukId(idPenjualan);
    setHighlightIndukId(idPenjualan);
    handleTabChange("bsu-bsi");
  };

  return (
    <div className="space-y-6 mx-4 lg:mx-6 min-w-0">
      <div className="flex items-center gap-3">
        <History className="size-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Riwayat Transaksi
          </h1>
          <p className="text-muted-foreground">
            {isBsuPetugas
              ? "Pantau riwayat setoran warga ke BSU dan penyerahan BSU ke BSI."
              : isBsiPetugas
                ? "Pantau riwayat setoran BSU ke BSI dan penjualan BSI ke pengepul."
                : "Pantau seluruh riwayat setoran warga ke BSU, penyerahan BSU ke BSI, dan penjualan BSI ke pengepul."}
          </p>
        </div>
      </div>

      {bankError && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
          Daftar BSU gagal dimuat. Periksa koneksi lalu muat ulang halaman.
        </div>
      )}

      <Tabs
        value={tab}
        onValueChange={handleTabChange}
        className="w-full min-w-0"
      >
        <TabsList className="w-full max-w-full justify-start overflow-x-auto flex-nowrap">
          {canViewWargaBsuTab && (
            <TabsTrigger value="warga-bsu" className="shrink-0">
              Setoran Warga ke BSU ({wargaTotal})
            </TabsTrigger>
          )}
          <TabsTrigger value="bsu-bsi" className="shrink-0">
            Setoran BSU ke BSI ({indukTotal})
          </TabsTrigger>
          {canViewBsiPengepulTab && (
            <TabsTrigger value="bsi-pengepul" className="shrink-0">
              {pengepulError ? (
                <span>
                  Jual BSI ke Pengepul (
                  <span className="text-destructive">!</span>)
                </span>
              ) : (
                `Jual BSI ke Pengepul (${pengepulTotal})`
              )}
            </TabsTrigger>
          )}
        </TabsList>

        {canViewWargaBsuTab && (
          <TabsContent value="warga-bsu" className="space-y-4 mt-4">
            <Card>
              <CardContent className="space-y-3">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                  <div className="space-y-1.5 w-full lg:max-w-xs">
                    <Label htmlFor="history-warga-bsu">BSU Penerima</Label>
                    <Select
                      value={wargaBsuId}
                      onValueChange={handleSelectWargaBsu}
                      disabled={isBsuPetugas || bankLoading || bsuOptions.length === 0}
                    >
                      <SelectTrigger id="history-warga-bsu" className="w-full">
                        <SelectValue placeholder="Pilih BSU" />
                      </SelectTrigger>
                      <SelectContent>
                        {bsuOptions.map((option) => (
                          <SelectItem key={option.id} value={option.id}>
                            {option.nama}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5 w-full lg:max-w-44">
                    <Label htmlFor="history-status-setor">Status Setor</Label>
                    <Select
                      value={wargaStatus}
                      onValueChange={(value) =>
                        setWargaStatus(value as "all" | StatusSetor)
                      }
                    >
                      <SelectTrigger
                        id="history-status-setor"
                        className="w-full"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="belum">Belum Disetor</SelectItem>
                        <SelectItem value="sudah">Sudah Disetor</SelectItem>
                        <SelectItem value="all">Semua</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="relative w-full lg:max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                    <Input
                      value={wargaSearch}
                      onChange={(e) => setWargaSearch(e.target.value)}
                      placeholder="Cari warga, petugas, atau jenis sampah..."
                      className="pl-9 pr-9"
                      disabled={!wargaBsuId}
                    />
                    {wargaSearch && (
                      <button
                        type="button"
                        onClick={() => setWargaSearch("")}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        aria-label="Hapus pencarian"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Menampilkan setoran berstatus Belum Disetor secara bawaan.
                  Klik baris untuk melihat rincian berat per jenis sampah, atau
                  klik status Sudah Disetor untuk membuka detail penyerahan ke
                  BSI.
                </p>
              </CardContent>
            </Card>

            <div className="rounded-lg border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8" />
                    <TableHead>Tanggal</TableHead>
                    <TableHead>Warga</TableHead>
                    <TableHead>Jenis Transaksi</TableHead>
                    <TableHead>Status Setor</TableHead>
                    <TableHead className="text-right">Total Berat</TableHead>
                    <TableHead className="text-right">Total Harga</TableHead>
                    <TableHead>Petugas</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {wargaLoading
                    ? Array.from({ length: 5 }).map((_, index) => (
                        <TableRow key={index}>
                          <TableCell colSpan={8}>
                            <Skeleton className="h-8 w-full" />
                          </TableCell>
                        </TableRow>
                      ))
                    : wargaRecords.map((item) => {
                        const expanded = expandedWargaId === item.id;
                        return (
                          <React.Fragment key={item.id}>
                            <TableRow
                              className="cursor-pointer"
                              onClick={() => handleToggleWargaDetail(item.id)}
                            >
                              <TableCell>
                                {expanded ? (
                                  <ChevronUp className="size-4 text-muted-foreground" />
                                ) : (
                                  <ChevronDown className="size-4 text-muted-foreground" />
                                )}
                              </TableCell>
                              <TableCell className="text-xs whitespace-nowrap">
                                {formatTanggal(item.tanggal)}
                              </TableCell>
                              <TableCell className="font-medium">
                                {item.warga.nama_lengkap || "-"}
                              </TableCell>
                              <TableCell>
                                <Badge variant="secondary">Setor Sampah</Badge>
                              </TableCell>
                              <TableCell
                                onClick={(e) => e.stopPropagation()}
                                className="whitespace-nowrap"
                              >
                                {item.id_penjualan_ke_induk ? (
                                  <Button
                                    type="button"
                                    variant="link"
                                    size="sm"
                                    className="h-auto p-0"
                                    onClick={() =>
                                      handleLihatSetoranBsi(
                                        wargaBsuId,
                                        item.id_penjualan_ke_induk as string,
                                      )
                                    }
                                  >
                                    <Badge variant="default">
                                      Sudah Disetor
                                    </Badge>
                                  </Button>
                                ) : (
                                  <Badge variant="outline">Belum Disetor</Badge>
                                )}
                              </TableCell>
                              <TableCell className="text-right whitespace-nowrap">
                                {formatKg(item.total_berat)} kg
                              </TableCell>
                              <TableCell className="text-right font-medium whitespace-nowrap">
                                {formatRupiah(item.total_harga)}
                              </TableCell>
                              <TableCell className="text-xs">
                                {item.petugas.nama_lengkap}
                              </TableCell>
                            </TableRow>
                            {expanded && (
                              <TableRow>
                                <TableCell colSpan={8} className="bg-muted/30">
                                  <div className="space-y-2 py-1">
                                    <p className="text-xs font-medium text-muted-foreground">
                                      Detail timbangan · transaksi:{" "}
                                      <span className="font-mono break-all">
                                        {item.transaksi_id || "-"}
                                      </span>
                                    </p>
                                    <div className="rounded-md border bg-background">
                                      <Table>
                                        <TableHeader>
                                          <TableRow>
                                            <TableHead>Jenis Sampah</TableHead>
                                            <TableHead className="text-right">
                                              Berat
                                            </TableHead>
                                            <TableHead className="text-right">
                                              Harga Nasabah
                                            </TableHead>
                                            <TableHead className="text-right">
                                              Subtotal
                                            </TableHead>
                                          </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                          {item.details.map((detail, index) => (
                                            <TableRow
                                              key={`${item.id}-${index}`}
                                            >
                                              <TableCell>
                                                {detail.nama_sampah}
                                              </TableCell>
                                              <TableCell className="text-right whitespace-nowrap">
                                                {formatKg(detail.berat_kg)}{" "}
                                                {detail.satuan}
                                              </TableCell>
                                              <TableCell className="text-right whitespace-nowrap">
                                                {formatRupiah(detail.harga)}
                                              </TableCell>
                                              <TableCell className="text-right whitespace-nowrap">
                                                {formatRupiah(detail.subtotal)}
                                              </TableCell>
                                            </TableRow>
                                          ))}
                                        </TableBody>
                                      </Table>
                                    </div>
                                  </div>
                                </TableCell>
                              </TableRow>
                            )}
                          </React.Fragment>
                        );
                      })}
                </TableBody>
              </Table>
            </div>

            {!wargaLoading && (wargaError || wargaRecords.length === 0) && (
              <div className="py-6 text-center text-sm text-muted-foreground">
                {wargaError ? (
                  <>
                    <p className="text-destructive">
                      Gagal memuat setoran warga.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-2"
                      onClick={() => refetchWarga()}
                    >
                      Coba Lagi
                    </Button>
                  </>
                ) : wargaStatus === "belum" ? (
                  "Belum ada setoran warga yang menunggu dikirim ke BSI untuk BSU ini."
                ) : wargaStatus === "sudah" ? (
                  "Belum ada setoran warga yang sudah dikirim ke BSI untuk BSU ini."
                ) : (
                  "Belum ada setoran warga untuk BSU ini."
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                Halaman {wargaPage} dari {Math.max(wargaTotalPages, 1)} ·{" "}
                {wargaTotal} transaksi
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={wargaPage <= 1 || wargaLoading || wargaFetching}
                  onClick={() => setWargaPage((prev) => prev - 1)}
                >
                  <ChevronLeft className="size-4" />
                  Sebelumnya
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={
                    wargaPage >= wargaTotalPages ||
                    wargaLoading ||
                    wargaFetching
                  }
                  onClick={() => setWargaPage((prev) => prev + 1)}
                >
                  Berikutnya
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          </TabsContent>
        )}

        <TabsContent value="bsu-bsi" className="space-y-4 mt-4">
          <Card>
            <CardContent className="space-y-3">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                <div className="space-y-1.5 w-full lg:max-w-xs">
                  <Label htmlFor="history-induk-bsu">BSU Pengirim</Label>
                  <Select
                    value={indukBsuId}
                    onValueChange={handleSelectIndukBsu}
                    disabled={isBsuPetugas || bankLoading || bsuOptions.length === 0}
                  >
                    <SelectTrigger id="history-induk-bsu" className="w-full">
                      <SelectValue placeholder="Pilih BSU" />
                    </SelectTrigger>
                    <SelectContent>
                      {!isBsuPetugas && (
                        <SelectItem value={ALL_BSU}>Semua BSU</SelectItem>
                      )}
                      {bsuOptions.map((option) => (
                        <SelectItem key={option.id} value={option.id}>
                          {option.nama}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="relative w-full lg:max-w-sm">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input
                    value={indukSearch}
                    onChange={(e) => handleChangeIndukSearch(e.target.value)}
                    placeholder="Cari BSU, petugas, atau jenis sampah..."
                    className="pl-9 pr-9"
                  />
                  {indukSearch && (
                    <button
                      type="button"
                      onClick={() => setIndukSearch("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label="Hapus pencarian"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Semua setoran BSU ke BSI berstatus Lunas secara otomatis dan
                langsung menambah saldo kas BSU.
              </p>
            </CardContent>
          </Card>

          <div className="rounded-lg border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8" />
                  <TableHead>Tanggal Serah</TableHead>
                  <TableHead>BSU Pengirim</TableHead>
                  <TableHead className="text-right">Total Berat</TableHead>
                  <TableHead className="text-right">Total Uang</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {indukLoading
                  ? Array.from({ length: 5 }).map((_, index) => (
                      <TableRow key={index}>
                        <TableCell colSpan={6}>
                          <Skeleton className="h-8 w-full" />
                        </TableCell>
                      </TableRow>
                    ))
                  : indukRecords.map((item) => {
                      const expanded = expandedIndukId === item.id;
                      return (
                        <React.Fragment key={item.id}>
                          <TableRow
                            className={
                              highlightIndukId === item.id
                                ? "bg-accent/60"
                                : undefined
                            }
                          >
                            <TableCell>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-7"
                                onClick={() => handleToggleIndukDetail(item.id)}
                                aria-label="Lihat detail"
                              >
                                {expanded ? (
                                  <ChevronUp className="size-4" />
                                ) : (
                                  <ChevronDown className="size-4" />
                                )}
                              </Button>
                            </TableCell>
                            <TableCell className="text-xs whitespace-nowrap">
                              {formatTanggal(item.tanggal_serah)}
                            </TableCell>
                            <TableCell>
                              <p className="font-medium">
                                {item.bank_sampah.nama}
                              </p>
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
                              <Badge variant="default">Lunas</Badge>
                            </TableCell>
                          </TableRow>
                          {expanded && (
                            <TableRow>
                              <TableCell colSpan={6} className="bg-muted/30">
                                <div className="space-y-2 py-1">
                                  <p className="text-xs font-medium text-muted-foreground">
                                    Detail setoran · transaksi pembayaran:{" "}
                                    <span className="font-mono break-all">
                                      {item.transaksi_id || "belum ada"}
                                    </span>
                                  </p>
                                  <div className="rounded-md border bg-background">
                                    <Table>
                                      <TableHeader>
                                        <TableRow>
                                          <TableHead>Jenis Sampah</TableHead>
                                          <TableHead className="text-right">
                                            Berat
                                          </TableHead>
                                          <TableHead className="text-right">
                                            Harga BSI
                                          </TableHead>
                                          <TableHead className="text-right">
                                            Subtotal
                                          </TableHead>
                                        </TableRow>
                                      </TableHeader>
                                      <TableBody>
                                        {item.details.map((detail, index) => (
                                          <TableRow key={`${item.id}-${index}`}>
                                            <TableCell>
                                              {detail.nama_sampah}
                                            </TableCell>
                                            <TableCell className="text-right whitespace-nowrap">
                                              {formatKg(detail.berat_kg)}{" "}
                                              {detail.satuan}
                                            </TableCell>
                                            <TableCell className="text-right whitespace-nowrap">
                                              {formatRupiah(
                                                detail.harga_satuan,
                                              )}
                                            </TableCell>
                                            <TableCell className="text-right whitespace-nowrap">
                                              {formatRupiah(detail.subtotal)}
                                            </TableCell>
                                          </TableRow>
                                        ))}
                                      </TableBody>
                                    </Table>
                                  </div>
                                </div>
                              </TableCell>
                            </TableRow>
                          )}
                        </React.Fragment>
                      );
                    })}
              </TableBody>
            </Table>
          </div>

          {!indukLoading && (indukError || indukRecords.length === 0) && (
            <div className="py-6 text-center text-sm text-muted-foreground">
              {indukError ? (
                <>
                  <p className="text-destructive">
                    Gagal memuat setoran ke BSI.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-2"
                    onClick={() => refetchInduk()}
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
              Halaman {indukPage} dari {Math.max(indukTotalPages, 1)} ·{" "}
              {indukTotal} setoran
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={indukPage <= 1 || indukLoading || indukFetching}
                onClick={() => setIndukPage((prev) => prev - 1)}
              >
                <ChevronLeft className="size-4" />
                Sebelumnya
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={
                  indukPage >= indukTotalPages || indukLoading || indukFetching
                }
                onClick={() => setIndukPage((prev) => prev + 1)}
              >
                Berikutnya
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        </TabsContent>

        {canViewBsiPengepulTab && (
          <TabsContent value="bsi-pengepul" className="space-y-4 mt-4">
            <Card>
              <CardContent className="space-y-3">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                  <div className="space-y-1.5 w-full lg:max-w-xs">
                    <Label htmlFor="history-pengepul-bsi">BSI Penjual</Label>
                    <Select
                      value={pengepulBsiId}
                      onValueChange={setPengepulBsiId}
                      disabled={
                        isBsiPetugas || bankLoading || bsiOptions.length === 0
                      }
                    >
                      <SelectTrigger
                        id="history-pengepul-bsi"
                        className="w-full"
                      >
                        <SelectValue placeholder="Pilih BSI" />
                      </SelectTrigger>
                      <SelectContent>
                        {!isBsiPetugas && (
                          <SelectItem value={ALL_BSI}>Semua BSI</SelectItem>
                        )}
                        {bsiOptions.map((option) => (
                          <SelectItem key={option.id} value={option.id}>
                            {option.nama}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5 w-full lg:max-w-xs">
                    <Label htmlFor="history-pengepul">Pengepul</Label>
                    <Select
                      value={pengepulId}
                      onValueChange={setPengepulId}
                      disabled={pengepulOptionsLoading}
                    >
                      <SelectTrigger id="history-pengepul" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ALL_PENGEPUL}>
                          Semua Pengepul
                        </SelectItem>
                        {pengepulOptions.map((option) => (
                          <SelectItem key={option.id} value={option.id}>
                            {option.nama}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="relative w-full lg:max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                    <Input
                      value={pengepulSearch}
                      onChange={(e) => setPengepulSearch(e.target.value)}
                      placeholder="Cari BSI, pengepul, petugas, atau jenis sampah..."
                      className="pl-9 pr-9"
                    />
                    {pengepulSearch && (
                      <button
                        type="button"
                        onClick={() => setPengepulSearch("")}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        aria-label="Hapus pencarian"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                {pengepulOptionsError && (
                  <p className="text-xs text-destructive">
                    Daftar pengepul gagal dimuat.{" "}
                    <button
                      type="button"
                      className="underline"
                      onClick={() => refetchPengepulOptions()}
                    >
                      Coba Lagi
                    </button>
                  </p>
                )}
              </CardContent>
            </Card>

            <div className="rounded-lg border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8" />
                    <TableHead>Tanggal Jual</TableHead>
                    <TableHead>BSI</TableHead>
                    <TableHead>Pengepul</TableHead>
                    <TableHead className="text-right">Total Berat</TableHead>
                    <TableHead className="text-right">
                      Total Pendapatan
                    </TableHead>
                    <TableHead>Petugas</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pengepulLoading
                    ? Array.from({ length: 5 }).map((_, index) => (
                        <TableRow key={index}>
                          <TableCell colSpan={7}>
                            <Skeleton className="h-8 w-full" />
                          </TableCell>
                        </TableRow>
                      ))
                    : pengepulRecords.map((item) => {
                        const expanded = expandedPengepulId === item.id;
                        return (
                          <React.Fragment key={item.id}>
                            <TableRow
                              className="cursor-pointer"
                              onClick={() =>
                                handleTogglePengepulDetail(item.id)
                              }
                            >
                              <TableCell>
                                {expanded ? (
                                  <ChevronUp className="size-4 text-muted-foreground" />
                                ) : (
                                  <ChevronDown className="size-4 text-muted-foreground" />
                                )}
                              </TableCell>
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
                              <TableCell className="text-xs">
                                {item.petugas.nama_lengkap}
                              </TableCell>
                            </TableRow>
                            {expanded && (
                              <TableRow>
                                <TableCell colSpan={7} className="bg-muted/30">
                                  <div className="space-y-2 py-1">
                                    <p className="text-xs font-medium text-muted-foreground">
                                      Detail penjualan · transaksi:{" "}
                                      <span className="font-mono break-all">
                                        {item.transaksi_id || "-"}
                                      </span>
                                    </p>
                                    <div className="rounded-md border bg-background overflow-x-auto">
                                      <Table>
                                        <TableHeader>
                                          <TableRow>
                                            <TableHead>Jenis Sampah</TableHead>
                                            <TableHead className="text-right">
                                              Berat
                                            </TableHead>
                                            <TableHead className="text-right">
                                              Harga Pengepul
                                            </TableHead>
                                            <TableHead className="text-right">
                                              Subtotal
                                            </TableHead>
                                          </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                          {item.details.map((detail, index) => (
                                            <TableRow
                                              key={`${item.id}-${index}`}
                                            >
                                              <TableCell>
                                                {detail.nama_sampah}
                                              </TableCell>
                                              <TableCell className="text-right whitespace-nowrap">
                                                {formatKg(detail.berat_kg)}{" "}
                                                {detail.satuan}
                                              </TableCell>
                                              <TableCell className="text-right whitespace-nowrap">
                                                {formatRupiah(
                                                  detail.harga_satuan,
                                                )}
                                              </TableCell>
                                              <TableCell className="text-right whitespace-nowrap">
                                                {formatRupiah(detail.subtotal)}
                                              </TableCell>
                                            </TableRow>
                                          ))}
                                        </TableBody>
                                      </Table>
                                    </div>
                                  </div>
                                </TableCell>
                              </TableRow>
                            )}
                          </React.Fragment>
                        );
                      })}
                </TableBody>
              </Table>
            </div>

            {!pengepulLoading &&
              (pengepulError || pengepulRecords.length === 0) && (
                <div className="py-6 text-center text-sm text-muted-foreground">
                  {pengepulError ? (
                    <>
                      <p className="text-destructive">
                        {pengepulLoadError ??
                          "Gagal memuat penjualan ke pengepul."}
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-2"
                        onClick={() => refetchPengepul()}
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
                Halaman {pengepulPage} dari {Math.max(pengepulTotalPages, 1)} ·{" "}
                {pengepulTotal} penjualan
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={
                    pengepulPage <= 1 || pengepulLoading || pengepulFetching
                  }
                  onClick={() => setPengepulPage((prev) => prev - 1)}
                >
                  <ChevronLeft className="size-4" />
                  Sebelumnya
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={
                    pengepulPage >= pengepulTotalPages ||
                    pengepulLoading ||
                    pengepulFetching
                  }
                  onClick={() => setPengepulPage((prev) => prev + 1)}
                >
                  Berikutnya
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
