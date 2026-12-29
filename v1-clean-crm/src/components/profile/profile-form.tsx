"use client";

import Image from "next/image";
import { useActionState, useEffect, useRef, useState } from "react";
import { Camera, Image as ImageIcon, Pencil } from "lucide-react";
import { changePassword, type AuthState } from "@/app/actions/auth";
import { updateProfile, type ProfileState } from "@/app/actions/profile";
import { compressImage } from "@/lib/compression";
import type { Profile } from "@/lib/types";

const initial: ProfileState = {};
const initialPassword: AuthState = {};

type ProfileFormProps = {
  profile: Profile & {
    email?: string | null;
    photo_path?: string | null;
    designation?: string | null;
    date_of_joining?: string | null;
  };
  avatarUrl: string | null;
  availableGroups: string[];
  availableBranches: string[];
  canEditScope: boolean;
};

export function ProfileForm({
  profile,
  avatarUrl,
  availableGroups,
  availableBranches,
  canEditScope,
}: ProfileFormProps) {
  const [state, action, pending] = useActionState(updateProfile, initial);
  const [passwordState, passwordAction, passwordPending] = useActionState(changePassword, initialPassword);
  const [menuOpen, setMenuOpen] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [photoStatus, setPhotoStatus] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const formPhoto = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const previewRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    setPhotoBusy(true);
    setPhotoStatus("Processing photo…");
    try {
      const result = await compressImage(file, 200);
      const transfer = new DataTransfer();
      transfer.items.add(result.file);
      if (formPhoto.current) formPhoto.current.files = transfer.files;
      const url = URL.createObjectURL(result.file);
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
      previewRef.current = url;
      setPreview(url);
      setPhotoStatus(`Photo ready · ${result.detail}`);
    } catch {
      setPhotoStatus("Could not process this photo. Please try another image.");
    } finally {
      setPhotoBusy(false);
      setMenuOpen(false);
    }
  }

  const groups = profile.groups ?? [];
  const branches = profile.branch_ids ?? [];
  const shownAvatar = preview ?? avatarUrl;

  return (
    <div className="space-y-3">
      <form action={action} className="space-y-3">
        <input type="hidden" name="scope_present" value="1" />

        <section className="card">
          <div className="eyebrow red">Profile photo</div>
          <div className="mt-3 flex flex-col items-center gap-2">
            <div className="relative">
              {shownAvatar ? (
                <Image src={shownAvatar} alt="Profile" width={96} height={96} unoptimized className="h-24 w-24 rounded-full border-2 border-brand object-cover" />
              ) : (
                <div className="grid h-24 w-24 place-items-center rounded-full bg-brand-soft text-2xl font-bold text-brand">{profile.name.charAt(0)}</div>
              )}
              <button
                type="button"
                aria-label="Edit profile photo"
                title="Edit photo"
                disabled={photoBusy}
                onClick={() => setMenuOpen((open) => !open)}
                className="absolute bottom-0 right-0 grid h-8 w-8 place-items-center rounded-full border-2 border-surface bg-brand text-white shadow-md hover:bg-brand-2 disabled:opacity-50"
              >
                <Pencil size={14} />
              </button>
            </div>

            {menuOpen ? (
              <div className="flex flex-wrap justify-center gap-2 rounded-lg border border-line bg-surface p-2 shadow-md">
                <button type="button" disabled={photoBusy} onClick={() => cameraInput.current?.click()} className="btn ghost sm">
                  <Camera size={15} /> Camera
                </button>
                <button type="button" disabled={photoBusy} onClick={() => galleryInput.current?.click()} className="btn ghost sm">
                  <ImageIcon size={15} /> Gallery / Upload
                </button>
              </div>
            ) : null}

            <input ref={formPhoto} type="file" name="photo" accept="image/*" className="hidden" />
            <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onPhoto(e.target.files?.[0])} />
            <input ref={galleryInput} type="file" accept="image/*" className="hidden" onChange={(e) => onPhoto(e.target.files?.[0])} />

            {photoStatus ? <p className="m-0 text-center text-[11px] text-muted">{photoStatus}</p> : null}
            <p className="m-0 text-center text-[11px] text-muted">Tap the pencil to take a new photo or pick one from your gallery. Save profile to apply.</p>
          </div>
        </section>

        <section className="card">
          <div className="eyebrow red">Personal details</div>
          <div className="fg3 mt-3">
            <div className="field"><label>Name</label><input name="name" defaultValue={profile.name} className="input" /></div>
            <div className="field"><label>Mobile (login)</label><input name="mobile" defaultValue={profile.mobile} maxLength={10} className="input" /></div>
            <div className="field"><label>Email</label><input name="email" type="email" defaultValue={profile.email ?? ""} className="input" /></div>
            <div className="field"><label>Designation</label><input name="designation" defaultValue={profile.designation ?? profile.role} className="input" /></div>
            <div className="field"><label>Date of joining</label><input name="date_of_joining" type="date" defaultValue={profile.date_of_joining ?? ""} className="input" /></div>
            <div className="field"><label>Role</label><input value={profile.role} readOnly className="input opacity-70" /></div>
          </div>
        </section>

        <section className="card">
          <div className="eyebrow red">Access scope</div>
          <p className="mb-0 mt-1 text-xs text-muted">
            {canEditScope
              ? "Select the groups and branches this account can access."
              : "Read-only: your group and branch scope is managed by an administrator."}
          </p>

          <div className="mt-3 text-left">
            <div className="eyebrow">Groups</div>
            <div className="mt-2 grid gap-1 sm:grid-cols-2">
              {availableGroups.map((group) => (
                <label key={group} className="chk">
                  <input type="checkbox" name="groups" value={group} defaultChecked={groups.includes(group)} disabled={!canEditScope} className="h-4 w-4 accent-brand" />
                  <span>{group}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="mt-4 text-left">
            <div className="eyebrow">Branch scope</div>
            <div className="mt-2 grid gap-1 sm:grid-cols-2">
              {availableBranches.map((branch) => (
                <label key={branch} className="chk">
                  <input type="checkbox" name="branch_ids" value={branch} defaultChecked={branches.includes(branch)} disabled={!canEditScope} className="h-4 w-4 accent-brand" />
                  <span>{branch}</span>
                </label>
              ))}
            </div>
          </div>

          {!canEditScope ? (
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {groups.length ? groups.map((group) => <span key={group} className="badge grey"><i />{group}</span>) : <span className="text-xs text-muted">No groups</span>}
              {branches.length ? branches.map((branch) => <span key={branch} className="badge red"><i />{branch}</span>) : <span className="text-xs text-muted">No branches</span>}
            </div>
          ) : null}
        </section>

        {state.error ? <div className="redbox text-center" role="alert">{state.error}</div> : null}
        {state.ok ? <div className="greenbox toast text-center" role="status">Profile saved successfully.</div> : null}

        <button disabled={pending} className="btn primary block">{pending ? "Saving…" : "Save profile"}</button>
      </form>

      <form action={passwordAction} className="card space-y-3">
        <div>
          <div className="eyebrow red">Change password</div>
          <p className="mb-0 mt-1 text-xs text-muted">Use at least 8 characters. You will return to Home once it is updated.</p>
        </div>
        <div className="fg3">
          <div className="field">
            <label htmlFor="profile-new-password">New password</label>
            <input id="profile-new-password" name="password" type="password" autoComplete="new-password" className="input" />
          </div>
          <div className="field">
            <label htmlFor="profile-confirm-password">Confirm password</label>
            <input id="profile-confirm-password" name="confirm" type="password" autoComplete="new-password" className="input" />
          </div>
        </div>
        {passwordState.error ? <p className="redbox m-0 text-center" role="alert">{passwordState.error}</p> : null}
        <button type="submit" disabled={passwordPending} className="btn primary block">{passwordPending ? "Updating…" : "Change password"}</button>
      </form>
    </div>
  );
}
