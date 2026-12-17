import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CheckCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api";
import { ImageUpload } from "@/components/ImageUpload";

export const Route = createFileRoute("/organizer/settings")({
  head: () => ({ meta: [{ title: "Settings · Organizer · Safwah" }] }),
  component: OrganizerSettingsPage,
});

type Bank = { name: string; code: string };
type ProfileStatus = {
  hasProfile: boolean;
  organizationName?: string;
  description?: string;
  website?: string;
  businessEmail?: string;
  phone?: string;
  bankName?: string;
  accountNumber?: string;
  accountName?: string;
  logo?: string;
};

function OrganizerSettingsPage() {
  const navigate = useNavigate();

  const [banks, setBanks] = useState<Bank[]>([]);
  const [loadingBanks, setLoadingBanks] = useState(true);
  const [profileStatus, setProfileStatus] = useState<ProfileStatus | null>(null);

  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [logo, setLogo] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [verifying, setVerifying] = useState(false);
  const [resolvedName, setResolvedName] = useState<string | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [description, setDescription] = useState("");
  const [website, setWebsite] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [changingBank, setChangingBank] = useState(false);
  useEffect(() => {
    // Load banks
    apiFetch<{ banks: Bank[] }>("/api/organizers/banks")
      .then((d) => setBanks(d.banks ?? []))
      .catch(() => {})
      .finally(() => setLoadingBanks(false));

    // Check existing profile
    apiFetch<{
      profile: {
        organizationName: string;
        description?: string;
        website?: string;
        businessEmail?: string;
        phone?: string;
        logo?: string;
        paystack: { bankName: string; accountNumber: string; accountName: string };
      };
    }>("/api/organizers/me")
      .then((d) =>
        setProfileStatus({
          hasProfile: true,
          organizationName: d.profile.organizationName,
          description: d.profile.description,
          website: d.profile.website,
          businessEmail: d.profile.businessEmail,
          phone: d.profile.phone,
          logo: d.profile.logo,
          bankName: d.profile.paystack?.bankName,
          accountNumber: d.profile.paystack?.accountNumber,
          accountName: d.profile.paystack?.accountName,
        }),
      )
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
      const res = await apiFetch<{ accountName: string }>("/api/organizers/resolve-account", {
        method: "POST",
        body: JSON.stringify({ bankCode, accountNumber }),
      });
      setResolvedName(res.accountName);
    } catch (err) {
      setVerifyError(
        (err as { message?: string })?.message ??
          "Could not verify account. Please check the details.",
      );
    } finally {
      setVerifying(false);
    }
  }

  async function handleSave() {
    if (!organizationName.trim()) {
      toast.error("Please enter your organization name.");
      return;
    }
    const changingBankNow = !isEditing || changingBank;
    if (changingBankNow && !resolvedName) {
      toast.error("Please verify your account number first.");
      return;
    }
    setSaving(true);
    try {
      const bankFields = changingBankNow
        ? {
            bankCode,
            bankName: banks.find((b) => b.code === bankCode)?.name,
            accountNumber,
          }
        : {};

      if (isEditing) {
        const res = await apiFetch<{
          profile: {
            organizationName: string;
            description?: string;
            website?: string;
            businessEmail?: string;
            phone?: string;
            logo?: string;
            paystack: { bankName: string; accountNumber: string; accountName: string };
          };
        }>("/api/organizers/profile", {
          method: "PATCH",
          body: JSON.stringify({
            organizationName,
            description: description || undefined,
            website: website || undefined,
            businessEmail: businessEmail || undefined,
            phone: phone || undefined,
            logo: logo || undefined,
            ...bankFields,
          }),
        });
        setProfileStatus({
          hasProfile: true,
          organizationName: res.profile.organizationName,
          description: res.profile.description,
          website: res.profile.website,
          businessEmail: res.profile.businessEmail,
          phone: res.profile.phone,
          logo: res.profile.logo,
          bankName: res.profile.paystack?.bankName,
          accountNumber: res.profile.paystack?.accountNumber,
          accountName: res.profile.paystack?.accountName,
        });
        toast.success("Profile updated.");
        setIsEditing(false);
      } else {
        await apiFetch("/api/organizers/profile", {
          method: "POST",
          body: JSON.stringify({
            organizationName,
            description: description || undefined,
            website: website || undefined,
            businessEmail: businessEmail || undefined,
            phone: phone || undefined,
            logo: logo || undefined,
            ...bankFields,
          }),
        });
        toast.success("Profile saved! You can now create events.");
        navigate({ to: "/organizer" });
      }
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  }
  if (profileStatus?.hasProfile && !isEditing) {
    return (
      <div className="mx-auto max-w-xl">
        <h1 className="font-display text-3xl text-ink">Settings</h1>
        <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl border border-border-warm bg-surface p-8 text-center">
          <CheckCircle className="h-10 w-10 text-sage" />
          <p className="font-display text-xl text-ink">Profile set up</p>
          <p className="text-sm text-muted-ink">
            Organization: <strong>{profileStatus.organizationName}</strong>
          </p>
          {profileStatus.description && (
            <p className="text-sm text-muted-ink">{profileStatus.description}</p>
          )}
          {(profileStatus.website || profileStatus.businessEmail || profileStatus.phone) && (
            <div className="flex flex-wrap justify-center gap-x-4 text-sm text-muted-ink">
              {profileStatus.website && <span>{profileStatus.website}</span>}
              {profileStatus.businessEmail && <span>{profileStatus.businessEmail}</span>}
              {profileStatus.phone && <span>{profileStatus.phone}</span>}
            </div>
          )}
          <div className="mt-2 w-full rounded-xl border border-border-warm bg-muted/40 px-4 py-3 text-left text-sm text-muted-ink">
            <p className="font-mono text-[11px] uppercase tracking-wider text-muted-ink/70">
              Payout Account
            </p>
            <p className="mt-1 text-ink">
              {profileStatus.bankName} — {profileStatus.accountNumber}
            </p>
            <p className="text-ink">{profileStatus.accountName}</p>
          </div>
          <p className="text-sm text-muted-ink">Bank account verified ✓</p>
          <Button
            variant="outline"
            className="mt-2"
            onClick={() => {
              setOrganizationName(profileStatus.organizationName ?? "");
              setDescription(profileStatus.description ?? "");
              setWebsite(profileStatus.website ?? "");
              setLogo(profileStatus.logo ?? "");
              setBusinessEmail(profileStatus.businessEmail ?? "");
              setPhone(profileStatus.phone ?? "");
              setBankCode("");
              setAccountNumber("");
              setResolvedName(null);
              setVerifyError(null);
              setChangingBank(false);
              setIsEditing(true);
            }}
          >
            Edit Profile
          </Button>
        </div>
      </div>
    );
  }
  const needsBankVerification = !isEditing || changingBank;
  const canSave = organizationName.trim().length > 0 && (!needsBankVerification || !!resolvedName);
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="font-display text-3xl text-ink">
        {isEditing ? "Edit Your Profile" : "Set Up Your Profile"}
      </h1>
      <p className="mt-1 text-sm text-muted-ink">
        {isEditing
          ? "Update your organization details or payout account below."
          : "Complete your organizer profile to start creating events and receiving payments."}
      </p>

      <div className="mt-6 flex flex-col gap-5 rounded-2xl border border-border-warm bg-surface p-6">
        <ImageUpload
          value={logo}
          onChange={setLogo}
          folder="organizer-logos"
          label="Organization Logo (optional)"
        />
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
          <Label>
            Business Email <span className="text-muted-ink">(optional)</span>
          </Label>
          <Input
            className="mt-1"
            type="email"
            placeholder="events@yourbusiness.com"
            value={businessEmail}
            onChange={(e) => setBusinessEmail(e.target.value)}
          />
        </div>

        <div>
          <Label>
            Phone <span className="text-muted-ink">(optional)</span>
          </Label>
          <Input
            className="mt-1"
            placeholder="080XXXXXXXX"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
        <div>
          <Label>
            Description <span className="text-muted-ink">(optional)</span>
          </Label>
          <Input
            className="mt-1"
            placeholder="A short description of your organization"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div>
          <Label>
            Website <span className="text-muted-ink">(optional)</span>
          </Label>
          <Input
            className="mt-1"
            placeholder="https://yourbusiness.com"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>
        <hr className="border-border-warm" />

        {/* Bank details */}
        {isEditing ? (
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-ink">Bank Account for Payouts</p>
            {!changingBank && (
              <Button
                type="button"
                variant="outline"
                className="h-8 px-3 text-xs"
                onClick={() => setChangingBank(true)}
              >
                Change bank details
              </Button>
            )}
          </div>
        ) : (
          <p className="text-sm font-medium text-ink">Bank Account for Payouts</p>
        )}
        {isEditing && !changingBank && (
          <p className="-mt-2 rounded-xl border border-border-warm bg-muted/40 px-4 py-3 text-sm text-muted-ink">
            {profileStatus?.bankName} — {profileStatus?.accountNumber} ({profileStatus?.accountName}
            )
          </p>
        )}
        {(!isEditing || changingBank) && (
          <>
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
                <option value="">{loadingBanks ? "Loading banks..." : "Select your bank"}</option>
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
                  {verifying ? <Loader2 className="h-4 w-4 animate-spin" /> : "Verify"}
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

              {verifyError && <p className="mt-2 text-sm text-ember">{verifyError}</p>}
            </div>
          </>
        )}
        <div className="flex gap-2">
          <Button onClick={handleSave} disabled={saving || !canSave} className="gap-2">
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Saving…
              </>
            ) : isEditing ? (
              "Save Changes"
            ) : (
              "Save Profile & Continue"
            )}
          </Button>
          {isEditing && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsEditing(false)}
              disabled={saving}
            >
              Cancel
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
