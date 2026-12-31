"use client";

import React, { useRef } from "react";
import type { DocumentItem } from "@/lib/types";
import { IconDelete, IconDownload, IconUpload, IconView } from "../Icons";

interface SharedTabDocRowProps {
  doc?: DocumentItem;
  label: string;
  badge?: string;
  isOptional?: boolean;
  compact?: boolean;
  onView: (doc: DocumentItem) => void;
  onUploadFile: (doc: DocumentItem, file: File) => void;
  onDownload: (doc: DocumentItem) => void;
  onDelete: (doc: DocumentItem) => void;
  onMissingToast: (msg: string) => void;
}

export function SharedTabDocRow({
  doc,
  label,
  badge,
  isOptional,
  compact,
  onView,
  onUploadFile,
  onDownload,
  onDelete,
  onMissingToast,
}: SharedTabDocRowProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const uploaded = Boolean(doc?.uploaded);

  const rowCls = uploaded
    ? "d5-doc-row ok-row"
    : isOptional
      ? "d5-doc-row opt-row"
      : "d5-doc-row miss-row";

  return (
    <div className={`${rowCls}${compact ? " compact" : ""}`}>
      <div className="d5-doc-left">
        {badge && (
          <span className={`d5-tag ${uploaded ? "ok" : isOptional ? "opt" : ""}`}>
            {badge}
          </span>
        )}
        <strong title={label}>{label}</strong>
      </div>
      <div className="d5-acts">
        <input
          ref={fileRef}
          type="file"
          accept="image/*,application/pdf"
          style={{ display: "none" }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f && doc) onUploadFile(doc, f);
          }}
        />
        <button
          type="button"
          className={`d5-ibtn ${uploaded ? "eye-g" : "eye-r"}`}
          title={uploaded ? `View ${label}` : `${label} not uploaded yet`}
          onClick={() => {
            if (!doc || !uploaded) {
              onMissingToast(`${label} not uploaded yet.`);
              return;
            }
            onView(doc);
          }}
        >
          <IconView />
        </button>
        <button
          type="button"
          className="d5-ibtn"
          title={`Upload ${label}`}
          onClick={() => {
            if (!doc) {
              onMissingToast(`Slot not initialized for ${label}.`);
              return;
            }
            fileRef.current?.click();
          }}
        >
          <IconUpload />
        </button>
        <button
          type="button"
          className="d5-ibtn"
          title={`Download ${label}`}
          onClick={() => {
            if (!doc || !uploaded) {
              onMissingToast(`${label} not uploaded yet.`);
              return;
            }
            onDownload(doc);
          }}
        >
          <IconDownload />
        </button>
        <button
          type="button"
          className="d5-ibtn del"
          title={`Delete ${label}`}
          onClick={() => {
            if (!doc || !uploaded) return;
            onDelete(doc);
          }}
        >
          <IconDelete />
        </button>
      </div>
    </div>
  );
}
