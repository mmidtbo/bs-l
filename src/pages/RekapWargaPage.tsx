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
import { useAuth } from "@/hooks/useAuth";
import { useBankSampahOptions } from "@/hooks/useBankSampah";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { usePenimbanganRiwayat } from "@/hooks/usePenimbangan";
import { formatRupiah } from "@/lib/types";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  ChartNoAxesCombined,
} from "lucide-react";
import * as React from "react";

const PAGE_SIZE = 10;
const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = Array.from({ length: 5 }, (_, i) =>
  String(CURRENT_YEAR - i),
);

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

export function RekapWargaPage() {
  const { user } = useAuth();
  const isBsuPetugas = user?.role === "petugas_bsu";
  const [bsuId, setBsuId] = React.useState(
    isBsuPetugas ? (user?.id_bank_sampah ?? "") : "",
  );
  const [tahun, setTahun] = React.useState(String(CURRENT_YEAR));
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const debouncedSearch = useDebouncedValue(search, 500);

  const {
    options: bankOptions,
    isLoading: bankLoading,
    isError: bankError,
  } = useBankSampahOptions();
  const bsuOptions = React.useMemo(
    () => bankOptions.filter((option) => option.tipe === "bsu"),
    [bankOptions],
  );

  React.useEffect(() => {
    if (isBsuPetugas && user?.id_bank_sampah) {
      setBsuId(user.id_bank_sampah);
      return;
    }
    if (!bsuId && bsuOptions.length > 0) {
      const own = bsuOptions.find(
        (option) => option.id === user?.id_bank_sampah,
      );
      setBsuId(own?.id ?? bsuOptions[0].id);
    }
  }, [isBsuPetugas, bsuId, bsuOptions, user?.id_bank_sampah]);

  React.useEffect(() => {
    setPage(1);
  }, [bsuId, tahun, debouncedSearch]);

  const {
    records,
    summary,
    total,
    totalPages,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = usePenimbanganRiwayat({
    idBankSampah: bsuId || undefined,
    dari: `${tahun}-01-01`,
    sampai: `${tahun}-12-31`,
    page,
    pageSize: PAGE_SIZE,
    search: debouncedSearch,
  });

  React.useEffect(() => {
    if (totalPages > 0 && page > totalPages) {
      setPage(totalPages);
    }
  }, [totalPages, page]);

  return (
    <div className="space-y-6 mx-4 lg:mx-6">
      <div className="flex items-center gap-3">
        <ChartNoAxesCombined className="size-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Rekapitulasi Tahunan Warga
          </h1>
          <p className="text-muted-foreground">
            Rekap total berat, nominal, dan jumlah setoran warga per tahun
            berdasarkan BSU dan pencarian nama
          </p>
        </div>
      </div>

      {bankError && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
          Daftar BSU gagal dimuat. Periksa koneksi lalu muat ulang halaman.
        </div>
      )}

      <Card>
        <CardContent className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1.5 w-full lg:max-w-xs">
            <Label htmlFor="rekap-bsu">BSU</Label>
            <Select
              value={bsuId}
              onValueChange={setBsuId}
              disabled={isBsuPetugas || bankLoading || bsuOptions.length === 0}
            >
              <SelectTrigger id="rekap-bsu" className="w-full">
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

          <div className="space-y-1.5 w-full lg:max-w-36">
            <Label htmlFor="rekap-tahun">Tahun</Label>
            <Select value={tahun} onValueChange={setTahun}>
              <SelectTrigger id="rekap-tahun" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {YEAR_OPTIONS.map((y) => (
                  <SelectItem key={y} value={y}>
                    {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="relative w-full lg:max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama warga..."
              className="pl-9 pr-9"
              disabled={!bsuId}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="Hapus pencarian"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total Berat</p>
            {isLoading ? (
              <Skeleton className="mt-1 h-7 w-24" />
            ) : (
              <p className="text-xl font-bold">
                {formatKg(summary?.total_berat ?? 0)} kg
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total Nominal</p>
            {isLoading ? (
              <Skeleton className="mt-1 h-7 w-28" />
            ) : (
              <p className="text-xl font-bold">
                {formatRupiah(summary?.total_nominal ?? 0)}
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Jumlah Setoran</p>
            {isLoading ? (
              <Skeleton className="mt-1 h-7 w-16" />
            ) : (
              <p className="text-xl font-bold">
                {summary?.jumlah_setoran ?? 0}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="rounded-lg border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tanggal</TableHead>
              <TableHead>Warga</TableHead>
              <TableHead>Status Setor</TableHead>
              <TableHead className="text-right">Total Berat</TableHead>
              <TableHead className="text-right">Total Harga</TableHead>
              <TableHead>Petugas</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading
              ? Array.from({ length: 5 }).map((_, index) => (
                  <TableRow key={index}>
                    <TableCell colSpan={6}>
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              : records.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="text-xs whitespace-nowrap">
                      {formatTanggal(item.tanggal)}
                    </TableCell>
                    <TableCell className="font-medium">
                      {item.warga.nama_lengkap || "-"}
                    </TableCell>
                    <TableCell>
                      {item.id_penjualan_ke_induk ? (
                        <Badge variant="default">Sudah Disetor</Badge>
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
                ))}
          </TableBody>
        </Table>
      </div>

      {!isLoading && (isError || records.length === 0) && (
        <div className="py-6 text-center text-sm text-muted-foreground">
          {isError ? (
            <>
              <p className="text-destructive">
                Gagal memuat rekapitulasi setoran warga.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={() => refetch()}
              >
                Coba Lagi
              </Button>
            </>
          ) : (
            `Belum ada setoran warga di tahun ${tahun} untuk filter ini.`
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          Halaman {page} dari {Math.max(totalPages, 1)} · {total} transaksi
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1 || isLoading || isFetching}
            onClick={() => setPage((prev) => prev - 1)}
          >
            <ChevronLeft className="size-4" />
            Sebelumnya
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages || isLoading || isFetching}
            onClick={() => setPage((prev) => prev + 1)}
          >
            Berikutnya
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
