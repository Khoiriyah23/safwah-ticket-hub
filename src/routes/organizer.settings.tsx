import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CheckCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api";

export const Route = createFileRoute("/organizer/settings")({
  head: () => ({ meta: [{ title: "Settings · Organizer · Safwah" }] }),
  component: OrganizerSettingsPage,
});

type Bank = { name: string; code: string };
type ProfileStatus = { hasProfile: boolean; organizationName?: string; accountName?: string };

function OrganizerSettingsPage() {
  const navigate = useNavigate();

  const [banks, setBanks] = useState<Bank[]>([]);
  const [loadingBanks, setLoadingBanks] = useState(true);
  const [profileStatus, setProfileStatus] = useState<ProfileStatus | null>(null);

  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [verifying, setVerifying] = useState(false);
  const [resolvedName, setResolvedName] = useState<string | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // Load banks
    apiFetch<{ banks: Bank[] }>("/api/organizers/banks")
      .then((d) => setBanks(d.banks ?? []))
      .catch(() => {})
      .finally(() => setLoadingBanks(false));

    // Check existing profile
    apiFetch<{ profile: { organizationName: string; accountName: string } }>("/api/organizers/me")
      .then((d) => setProfileStatus({ hasProfile: true, ...d.profile }))
      .catch(() => setProfileStatus({ hasProfile: false }));
  }, []);

  async function handleVerify() {
    setVerifyError(null);
    setResolvedName(null);
    if (!bankCode || accountNumber.length !== 10) {
      setVerifyError("Please select a bank and enter a 10-digit account number.");
      return;
    }
    setVerifying(true);
    try {
      const res = await apiFetch<{ accountName: string }>(
        "/api/organizers/resolve-account",
        {
          method: "POST",
          body: JSON.stringify({ bankCode, accountNumber }),
        }
      );
      setResolvedName(res.accountName);
    } catch (err) {
      setVerifyError(
        (err as { message?: string })?.message ??
          "Could not verify account. Please check the details."
      );
    } finally {
      setVerifying(false);
    }
  }

  async function handleSave() {
    if (!resolvedName) {
      toast.error("Please verify your account number first.");
      return;
    }
    if (!organizationName.trim()) {
      toast.error("Please enter your organization name.");
      return;
    }
    setSaving(true);
    try {
      await apiFetch("/api/organizers/profile", {
        method: "POST",
        body: JSON.stringify({
          organizationName,
          businessEmail: businessEmail || undefined,
          phone: phone || undefined,
          bankCode,
          accountNumber,
        }),
      });
      toast.success("Profile saved! You can now create events.");
      navigate({ to: "/organizer" });
    } catch (err) {
      toast.error(
        (err as { message?: string })?.message ?? "Failed to save profile."
      );
    } finally {
      setSaving(false);
    }
  }

  if (profileStatus?.hasProfile) {
    return (
      <div className="mx-auto max-w-xl">
        <h1 className="font-display text-3xl text-ink">Settings</h1>
        <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl border border-border-warm bg-surface p-8 text-center">
          <CheckCircle className="h-10 w-10 text-sage" />
          <p className="font-display text-xl text-ink">Profile set up</p>
          <p className="text-sm text-muted-ink">
            Organization: <strong>{profileStatus.organizationName}</strong>
          </p>
          <p className="text-sm text-muted-ink">
            Bank account verified ✓
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="font-display text-3xl text-ink">Set Up Your Profile</h1>
      <p className="mt-1 text-sm text-muted-ink">
        Complete your organizer profile to start creating events and receiving payments.
      </p>

      <div className="mt-6 flex flex-col gap-5 rounded-2xl border border-border-warm bg-surface p-6">

        {/* Organization details */}
        <div>
          <Label>Organization Name</Label>
          <Input
            className="mt-1"
            placeholder="e.g. Buckwyld Media"
            value={organizationName}
            onChange={(e) => setOrganizationName(e.target.value)}
          />
        </div>

        <div>
          <Label>Business Email <span className="text-muted-ink">(optional)</span></Label>
          <Input
            className="mt-1"
            type="email"
            placeholder="events@yourbusiness.com"
            value={businessEmail}
            onChange={(e) => setBusinessEmail(e.target.value)}
          />
        </div>

        <div>
          <Label>Phone <span className="text-muted-ink">(optional)</span></Label>
          <Input
            className="mt-1"
            placeholder="080XXXXXXXX"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>

        <hr className="border-border-warm" />

        {/* Bank details */}
        <p className="text-sm font-medium text-ink">
          Bank Account for Payouts
        </p>

        <div>
          <Label>Bank</Label>
          <select
            className="mt-1 w-full rounded-xl border border-border-warm bg-transparent px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/20"
            value={bankCode}
            onChange={(e) => {
              setBankCode(e.target.value);
              setResolvedName(null);
              setVerifyError(null);
            }}
          >
            <option value="">
              {loadingBanks ? "Loading banks..." : "Select your bank"}
            </option>
            {banks.map((b) => (
              <option key={b.code} value={b.code}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <Label>Account Number</Label>
          <div className="mt-1 flex gap-2">
            <Input
              placeholder="10-digit account number"
              value={accountNumber}
              maxLength={10}
              onChange={(e) => {
                setAccountNumber(e.target.value.replace(/\D/g, ""));
                setResolvedName(null);
                setVerifyError(null);
              }}
            />
            <Button
              variant="outline"
              onClick={handleVerify}
              disabled={verifying || accountNumber.length !== 10 || !bankCode}
              className="shrink-0"
            >
              {verifying ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Verify"
              )}
            </Button>
          </div>

          {resolvedName && (
            <div className="mt-2 flex items-center gap-2 rounded-lg bg-sage/10 px-3 py-2 text-sm text-sage">
              <CheckCircle className="h-4 w-4 shrink-0" />
              <span>
                Account verified: <strong>{resolvedName}</strong>
              </span>
            </div>
          )}

          {verifyError && (
            <p className="mt-2 text-sm text-ember">{verifyError}</p>
          )}
        </div>

        <Button
          onClick={handleSave}
          disabled={saving || !resolvedName || !organizationName.trim()}
          className="gap-2"
        >
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Saving…
            </>
          ) : (
            "Save Profile & Continue"
          )}
        </Button>
      </div>
    </div>
  );
}