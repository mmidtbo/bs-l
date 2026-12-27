import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { useBankSampahOptions } from "@/hooks/useBankSampah";
import { usePetugas } from "@/hooks/usePetugas";
import {
  ROLE_LABELS,
  TIPE_LABELS,
  type BankSampahTipe,
  type PetugasRole,
} from "@/lib/types";
import { UserPlus } from "lucide-react";
import * as React from "react";

const EMPTY_FORM = {
  username: "",
  nama: "",
  password: "",
  role: "petugas_bsu" as PetugasRole,
  idBankSampah: "",
  isSuperUser: false,
};

export function PetugasPage() {
  const { user } = useAuth();
  const { create } = usePetugas();
  const {
    options: bankOptions,
    isLoading: bankLoading,
    isError: bankError,
    loadError: bankLoadError,
    refetch: refetchBank,
  } = useBankSampahOptions();

  const [form, setForm] = React.useState(EMPTY_FORM);
  const [formError, setFormError] = React.useState("");

  // Only a superuser may grant the superuser flag.
  const canGrantSuperUser = user?.isSuperUser === true;

  // Bound roles must be tied to a matching unit; admins may stay unbound.
  const expectedTipe: BankSampahTipe | null =
    form.role === "petugas_bsu"
      ? "bsu"
      : form.role === "petugas_bsi"
        ? "bsi"
        : null;
  const unitChoices = React.useMemo(
    () =>
      expectedTipe
        ? bankOptions.filter((option) => option.tipe === expectedTipe)
        : bankOptions,
    [bankOptions, expectedTipe],
  );

  // Changing role invalidates a unit picked for the previous role's type.
  React.useEffect(() => {
    setForm((prev) =>
      prev.idBankSampah ? { ...prev, idBankSampah: "" } : prev,
    );
  }, [form.role]);

  // A stale unit id from another account must not be submitted.
  React.useEffect(() => {
    if (
      !bankLoading &&
      !bankError &&
      form.idBankSampah &&
      !unitChoices.some((option) => option.id === form.idBankSampah)
    ) {
      setForm((prev) => ({ ...prev, idBankSampah: "" }));
    }
  }, [bankLoading, bankError, unitChoices, form.idBankSampah]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (form.username.trim().length < 4) {
      setFormError("Username minimal 4 karakter.");
      return;
    }
    if (form.nama.trim().length < 4) {
      setFormError("Nama lengkap minimal 4 karakter.");
      return;
    }
    if (form.password.length < 8) {
      setFormError("Password minimal 8 karakter.");
      return;
    }
    if (expectedTipe && !form.idBankSampah) {
      setFormError(
        `Bank sampah ${expectedTipe.toUpperCase()} wajib dipilih.`,
      );
      return;
    }

    create.mutate(
      {
        username: form.username.trim(),
        password: form.password,
        nama_lengkap: form.nama.trim(),
        role: form.role,
        isSuperUser: canGrantSuperUser ? form.isSuperUser : undefined,
        id_bank_sampah: form.idBankSampah || null,
      },
      {
        onSuccess: () => {
          setForm({ ...EMPTY_FORM, role: form.role });
          setFormError("");
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col mx-4 lg:mx-6 gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Petugas</h1>
          <p className="text-muted-foreground">
            Pendaftaran akun petugas, hanya untuk admin
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          Masuk sebagai
          <Badge variant="outline">{user ? ROLE_LABELS[user.role] : ""}</Badge>
        </div>
      </div>

      <Card className="mx-4 lg:mx-6 max-w-xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <UserPlus className="size-4" />
            Tambah Petugas
          </CardTitle>
          <CardDescription>
            Akun baru dapat dibuat oleh admin atau superuser. Petugas baru bisa
            langsung masuk setelah dibuat.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="pt-username">
                Username <span className="text-destructive">*</span>
              </Label>
              <Input
                id="pt-username"
                placeholder="Minimal 4 karakter"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pt-nama">
                Nama Lengkap <span className="text-destructive">*</span>
              </Label>
              <Input
                id="pt-nama"
                placeholder="Nama lengkap petugas"
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pt-password">
                Password <span className="text-destructive">*</span>
              </Label>
              <Input
                id="pt-password"
                type="password"
                placeholder="Minimal 8 karakter"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                autoComplete="new-password"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>
                Peran <span className="text-destructive">*</span>
              </Label>
              <Select
                value={form.role}
                onValueChange={(v) =>
                  setForm({ ...form, role: v as PetugasRole })
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(ROLE_LABELS) as PetugasRole[]).map((role) => (
                    <SelectItem key={role} value={role}>
                      {ROLE_LABELS[role]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pt-bank-sampah">
                Bank Sampah {expectedTipe ? (
                  <span className="text-destructive">*</span>
                ) : null}
              </Label>
              <Select
                value={form.idBankSampah || (expectedTipe ? "" : "none")}
                onValueChange={(v) =>
                  setForm({ ...form, idBankSampah: v === "none" ? "" : v })
                }
                disabled={bankLoading || bankError}
              >
                <SelectTrigger id="pt-bank-sampah" className="w-full">
                  <SelectValue
                    placeholder={
                      expectedTipe
                        ? `Pilih bank sampah ${expectedTipe.toUpperCase()}`
                        : "Pilih bank sampah (opsional)"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {!expectedTipe && (
                    <SelectItem value="none">
                      Tanpa unit (akses semua)
                    </SelectItem>
                  )}
                  {unitChoices.map((option) => (
                    <SelectItem key={option.id} value={option.id}>
                      {option.nama} ({TIPE_LABELS[option.tipe]})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {bankLoading && (
                <p className="text-xs text-muted-foreground">
                  Memuat daftar bank sampah...
                </p>
              )}
              {bankError && (
                <div className="flex items-center gap-2 text-xs text-destructive">
                  <span>Gagal memuat bank sampah{bankLoadError ? `: ${bankLoadError}` : "."}</span>
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-auto p-0"
                    onClick={() => refetchBank()}
                  >
                    Coba Lagi
                  </Button>
                </div>
              )}
              {!expectedTipe && !bankError && (
                <p className="text-xs text-muted-foreground">
                  Kosongkan untuk memberi akses ke semua unit.
                </p>
              )}
            </div>

            {canGrantSuperUser && (
              <div className="flex items-center gap-2">
                <Checkbox
                  id="pt-superuser"
                  checked={form.isSuperUser}
                  onCheckedChange={(checked) =>
                    setForm({ ...form, isSuperUser: checked === true })
                  }
                />
                <Label htmlFor="pt-superuser" className="font-normal">
                  Jadikan superuser
                </Label>
              </div>
            )}

            {formError && (
              <p className="text-sm text-destructive">{formError}</p>
            )}
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? "Menyimpan..." : "Tambah Petugas"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
