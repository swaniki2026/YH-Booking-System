"use client";

import { useRef, useState } from "react";
import { compressImage } from "@/lib/compression";
import { suggestParivahanFilename, validateParivahanFilename } from "@/lib/parivahan-naming";

export function CompressedUpload({
  name,
  accept,
  limitKb = 200,
  category,
  refHint,
}: {
  name: string;
  accept?: string;
  limitKb?: number;
  category?: string;
  refHint?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState("Choose a file from your device");
  const [error, setError] = useState<string | null>(null);
  const [validName, setValidName] = useState(false);
  const [busy, setBusy] = useState(false);

  const expectedExample = category ? suggestParivahanFilename(category, refHint) : null;

  async function onFile(file: File | undefined) {
    if (!file || !input.current) return;
    setError(null);
    setValidName(false);

    if (category) {
      const check = validateParivahanFilename(file.name, category, refHint);
      if (!check.ok) {
        input.current.value = "";
        setError(check.error);
        setStatus("Invalid filename — rename and re-upload");
        return;
      }
      setValidName(true);
    }

    setBusy(true);
    setStatus("Compressing…");
    try {
      const result = await compressImage(file, limitKb);
      const transfer = new DataTransfer();
      transfer.items.add(result.file);
      input.current.files = transfer.files;
      setStatus(`${category ? "✓ " : ""}${file.name} · ${result.detail}`);
    } catch {
      setStatus("Could not compress — original retained");
    } finally {
      setBusy(false);
    }
  }

  async function onCamera(file: File | undefined) {
    if (!file) return;
    setError(null);
    setValidName(false);
    setBusy(true);
    setStatus("Compressing camera image…");
    try {
      const result = await compressImage(file, limitKb);
      const renamed = category
        ? new File([result.file], suggestParivahanFilename(category, refHint, "jpg"), { type: result.file.type || "image/jpeg" })
        : result.file;
      const transfer = new DataTransfer();
      transfer.items.add(renamed);
      if (input.current) input.current.files = transfer.files;
      setValidName(Boolean(category));
      setStatus(`${category ? "✓ " : ""}${renamed.name} · ${result.detail}`);
    } catch {
      setStatus("Could not compress — original retained");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <input
        ref={input}
        type="file"
        name={name}
        accept={accept}
        className="hidden"
        disabled={busy}
        onChange={(e) => onFile(e.target.files?.[0])}
      />
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        disabled={busy}
        onChange={(e) => {
          onCamera(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div className={`upload ${error ? "!border-brand !bg-brand-soft/40" : validName ? "!border-ok !bg-ok-soft/30" : ""}`}>
        <div className="truncate font-medium">{status}</div>
        <div className="uploadOpts">
          <button type="button" className="uploadBtn" disabled={busy} onClick={() => input.current?.click()}>Files</button>
          <button type="button" className="uploadBtn" disabled={busy} onClick={() => camera.current?.click()}>Camera</button>
          <button type="button" className="uploadBtn" disabled={busy} onClick={() => input.current?.click()}>Gallery</button>
        </div>
        <div className="small mt-1">Max {limitKb} KB · Parivahan safe</div>
        {expectedExample ? (
          <div className="mt-1 text-[10px] leading-tight text-muted">
            Rename to: <b className="text-heading">{expectedExample}</b> (no spaces/symbols)
          </div>
        ) : null}
        {error ? (
          <div className="mt-1 text-[10px] font-semibold leading-tight text-brand" role="alert">
            {error}
          </div>
        ) : null}
      </div>
    </div>
  );
}
