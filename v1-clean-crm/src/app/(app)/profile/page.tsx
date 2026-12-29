import { ProfileForm } from "@/components/profile/profile-form";
import { getProfile, isPrivileged } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { BRANCHES, GROUPS } from "@/lib/types";

export default async function ProfilePage() {
  const profile = await getProfile();
  if (!profile) return null;

  const admin = createAdminClient();

  let avatarUrl: string | null = null;
  const photoPath = profile.photo_path;
  if (photoPath) {
    const { data } = await admin.storage.from("avatars").createSignedUrl(String(photoPath), 3600);
    avatarUrl = data?.signedUrl ?? null;
  }

  const availableGroups = Array.from(new Set<string>([...GROUPS, ...(profile.groups ?? [])])).filter(Boolean).sort();
  const availableBranches = Array.from(new Set<string>([...BRANCHES, ...(profile.branch_ids ?? [])])).filter(Boolean).sort();

  return (
    <div className="space-y-3">
      <div>
        <h1 className="m-0 text-xl font-bold text-heading">My profile</h1>
        <p className="mb-0 mt-1 text-xs text-muted">Your login, contact details and branch scope</p>
      </div>
      <ProfileForm
        profile={profile}
        avatarUrl={avatarUrl}
        availableGroups={availableGroups}
        availableBranches={availableBranches}
        canEditScope={isPrivileged(profile)}
      />
    </div>
  );
}
