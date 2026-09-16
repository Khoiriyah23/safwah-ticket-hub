import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiFetch, naira } from "@/lib/api";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";

export const Route = createFileRoute("/admin/guest-packages")({
  head: () => ({ meta: [{ title: "Guest Packages · Admin · Safwah" }] }),
  component: AdminGuestPackagesPage,
});

type PackageType = "standard" | "application";

type GuestPackage = {
  _id: string;
  guests: number;
  priceKobo: number;
  isActive: boolean;
  type: PackageType;
};

function AdminGuestPackagesPage() {
  const [packages, setPackages] = useState<GuestPackage[]>([]);
  const [activeTab, setActiveTab] = useState<PackageType>("standard");
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<GuestPackage | null>(null);
  const [guests, setGuests] = useState("");
  const [priceNaira, setPriceNaira] = useState("");
  const [saving, setSaving] = useState(false);
  const { confirm, ConfirmDialog } = useConfirmDialog();

  function load() {
    setLoading(true);
    apiFetch<{ packages: GuestPackage[] }>("/api/admin/guest-packages")
      .then((res) => setPackages(res.packages))
      .catch(() => toast.error("Couldn't load guest packages."))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  function openCreate() {
    setEditing(null);
    setGuests("");
    setPriceNaira("");
    setDialogOpen(true);
  }

  const visiblePackages = packages.filter((p) => (p.type ?? "standard") === activeTab);

  function openEdit(pkg: GuestPackage) {
    setEditing(pkg);
    setGuests(String(pkg.guests));
    setPriceNaira(String(pkg.priceKobo / 100));
    setDialogOpen(true);
  }

  async function handleSave() {
    const guestsNum = Number(guests);
    const priceNum = Number(priceNaira);

    if (!guestsNum || guestsNum < 1) {
      toast.error("Enter a valid guest count.");
      return;
    }
    if (!priceNum || priceNum < 0) {
      toast.error("Enter a valid price.");
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await apiFetch(`/api/admin/guest-packages/${editing._id}`, {
          method: "PATCH",
          body: JSON.stringify({ guests: guestsNum, priceKobo: Math.round(priceNum * 100) }),
        });
        toast.success("Package updated.");
      } else {
        await apiFetch("/api/admin/guest-packages", {
          method: "POST",
          body: JSON.stringify({
            guests: guestsNum,
            priceKobo: Math.round(priceNum * 100),
            type: activeTab,
          }),
        });
        toast.success("Package created.");
      }
      setDialogOpen(false);
      load();
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(pkg: GuestPackage) {
    try {
      await apiFetch(`/api/admin/guest-packages/${pkg._id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !pkg.isActive }),
      });
      setPackages((prev) =>
        prev.map((p) => (p._id === pkg._id ? { ...p, isActive: !p.isActive } : p)),
      );
    } catch {
      toast.error("Couldn't update package.");
    }
  }

  async function handleDelete(pkg: GuestPackage) {
    const ok = await confirm({
      title: `Delete the ${pkg.guests}-guest package?`,
      description: "This can't be undone. Organizers will no longer be able to buy this package.",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;

    try {
      await apiFetch(`/api/admin/guest-packages/${pkg._id}`, { method: "DELETE" });
      toast.success("Package deleted.");
      setPackages((prev) => prev.filter((p) => p._id !== pkg._id));
    } catch {
      toast.error("Couldn't delete package.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink">Guest packages</h1>
          <p className="text-sm text-muted-ink">
            Pricing tiers organizers see when buying guest capacity for invitation events.
          </p>
        </div>
                <Button onClick={openCreate} className="gap-2">
          <Plus className="h-4 w-4" /> Add package
        </Button>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("standard")}
          className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
            activeTab === "standard"
              ? "border-ink bg-ink text-paper"
              : "border-border-warm text-ink hover:border-ink"
          }`}
        >
          Standard
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("application")}
          className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
            activeTab === "application"
              ? "border-ink bg-ink text-paper"
              : "border-border-warm text-ink hover:border-ink"
          }`}
        >
          Application-Gated
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spintext-muted-ink" />
        </div>
      ) : visiblePackages.length === 0 ? (
        <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
          No {activeTab === "application" ? "application-gated" : "standard"} packages yet.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {visiblePackages.map((pkg) => (
            <div
              key={pkg._id}
              className="flex items-center justify-between rounded-xl border border-border-warm bg-surface p-4"
            >
              <div>
                <p className="font-medium text-ink">{pkg.guests} guests</p>
                <p className="text-xs text-muted-ink">{naira(pkg.priceKobo / 100)}</p>
              </div>
              <div className="flex items-center gap-4">
                <Switch checked={pkg.isActive} onCheckedChange={() => handleToggleActive(pkg)} />
                <button onClick={() => openEdit(pkg)} aria-label="Edit package">
                  <Pencil className="h-4 w-4 text-muted-ink hover:text-ink" />
                </button>
                <button onClick={() => handleDelete(pkg)} aria-label="Delete package">
                  <Trash2 className="h-4 w-4 text-muted-ink hover:text-ember" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit package" : "Add package"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="guests">Guest count</Label>
              <Input
                id="guests"
                type="number"
                min={1}
                value={guests}
                onChange={(e) => setGuests(e.target.value)}
                placeholder="100"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="price">Price (₦)</Label>
              <Input
                id="price"
                type="number"
                min={0}
                value={priceNaira}
                onChange={(e) => setPriceNaira(e.target.value)}
                placeholder="2000"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving} className="gap-2">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? "Save changes" : "Create package"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {ConfirmDialog}
    </div>
  );
}
