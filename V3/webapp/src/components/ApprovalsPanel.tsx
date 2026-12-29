"use client";

import React from "react";
import type { ApprovalsState, UserRole } from "@/lib/types";
import { IconCheck, IconClock, IconLock } from "./Icons";

interface Props {
  approvals: ApprovalsState;
  role: UserRole;
  onUpdate: (patch: Partial<ApprovalsState>, toastMsg: string) => void;
  onToast: (msg: string) => void;
}

export function ApprovalsPanel({ approvals: a, role, onUpdate, onToast }: Props) {
  const canAccountsApprove = role === "Accounts" || role === "Admin";

  function handleAccountsToggle() {
    if (!canAccountsApprove) {
      onToast("Locked: Switch Role to 'Accounts' or 'Admin' to approve OK for Passing");
      return;
    }
    const next = !a.accountsOk;
    onUpdate(
      { accountsOk: next },
      next
        ? "Accounts 'OK for Passing' APPROVED — Tax, Vahan & HSRP unlocked!"
        : "Accounts 'OK for Passing' reverted to Pending (downstream steps locked)"
    );
  }

  function handleTaxOk() {
    if (!a.accountsOk) {
      onToast("Blocked: Accounts 'OK for Passing' is mandatory before Tax Payment!");
      return;
    }
    if (!a.taxPressName.trim()) {
      onToast("Please type Officer Name before pressing OK for Tax Payment");
      return;
    }
    onUpdate({ taxPaid: true }, `Tax Payment authorized by ${a.taxPressName}`);
  }

  function handleGatedToggle(key: "taxPaid" | "hsrpOrdered") {
    if (!a.accountsOk) {
      onToast("Blocked: Accounts 'OK for Passing' is mandatory before Tax or HSRP!");
      return;
    }
    onUpdate({ [key]: !a[key] }, "Approval status updated");
  }

  return (
    <section className="panel approvals-panel">
      <div className="panel-head">
        <div className="panel-title">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
            <path d="m9 12 2 2 4-4" />
          </svg>
          Approvals, Tax &amp; HSRP Control
        </div>
        <span className="panel-tag">Vahan Readiness</span>
      </div>

      <div className="approvals-grid">
        <div className="ctrl-row">
          <span className="ctrl-label">Ok for Passing</span>
          <div className="ctrl-right">
            <button
              type="button"
              className={`status-pill ${a.passingOk ? "approved" : "pending"}`}
              onClick={() => onUpdate({ passingOk: !a.passingOk }, "Passing approval updated")}
            >
              {a.passingOk ? <IconCheck /> : <IconClock />}
              <span>{a.passingOk ? "Approved" : "Pending"}</span>
            </button>
            <input
              type="text"
              className="ctrl-input"
              placeholder="Type Name"
              value={a.passingName}
              onChange={(e) => onUpdate({ passingName: e.target.value }, "Approver name updated")}
            />
          </div>
        </div>

        <div
          className="ctrl-row"
          style={!a.accountsOk ? { background: "#FEF2F2", borderColor: "#FCA5A5" } : undefined}
        >
          <span className="ctrl-label">
            Accounts Ok for Passing{" "}
            <small style={{ color: "var(--honda-red)", fontWeight: 700 }}>(Mandatory)</small>
          </span>
          <div className="ctrl-right">
            <button
              type="button"
              className={`status-pill ${a.accountsOk ? "approved" : "pending"}`}
              onClick={handleAccountsToggle}
            >
              {a.accountsOk ? <IconCheck /> : <IconLock />}
              <span>{a.accountsOk ? "Approved" : "Pending"}</span>
            </button>
            <span className="status-pill locked">
              <IconLock /> Accounts ID Only
            </span>
          </div>
        </div>

        <div className="ctrl-row">
          <span className="ctrl-label">
            Press OK for Tax Payment{" "}
            {!a.accountsOk && <small style={{ color: "#B45309" }}>(Accounts OK Req)</small>}
          </span>
          <div className="ctrl-right">
            <button
              type="button"
              className="btn-press-ok"
              style={!a.accountsOk ? { opacity: 0.55 } : undefined}
              onClick={handleTaxOk}
            >
              Press OK
            </button>
            <input
              type="text"
              className="ctrl-input"
              placeholder="Name / Type Name"
              value={a.taxPressName}
              onChange={(e) => onUpdate({ taxPressName: e.target.value }, "Officer name updated")}
            />
          </div>
        </div>

        <div className="ctrl-row">
          <span className="ctrl-label">Tax Status</span>
          <div className="ctrl-right">
            <button
              type="button"
              className={`status-pill ${a.taxPaid ? "approved" : "pending"}`}
              onClick={() => handleGatedToggle("taxPaid")}
            >
              {a.taxPaid ? <IconCheck /> : <IconClock />}
              <span>{a.taxPaid ? "Paid" : "Unpaid"}</span>
            </button>
            <span className="status-pill locked">Challan in Vault</span>
          </div>
        </div>

        <div className="ctrl-row">
          <span className="ctrl-label">HSRP</span>
          <div className="ctrl-right">
            <button
              type="button"
              className={`status-pill ${a.hsrpOrdered ? "approved" : "pending"}`}
              onClick={() => handleGatedToggle("hsrpOrdered")}
            >
              {a.hsrpOrdered ? <IconCheck /> : <IconClock />}
              <span>{a.hsrpOrdered ? "Ordered" : "Pending"}</span>
            </button>
            <input
              type="date"
              className="ctrl-input tabular"
              value={a.hsrpOrderDate}
              onChange={(e) => onUpdate({ hsrpOrderDate: e.target.value }, "HSRP order date updated")}
              title="Default Date"
            />
          </div>
        </div>

        <div className="ctrl-row">
          <span className="ctrl-label">HSRP Recd</span>
          <div className="ctrl-right">
            <input
              type="date"
              className="ctrl-input tabular"
              value={a.hsrpRecdDate}
              onChange={(e) => {
                if (!a.accountsOk) {
                  onToast("Blocked: Accounts 'OK for Passing' is mandatory before HSRP Recd!");
                  return;
                }
                onUpdate({ hsrpRecdDate: e.target.value }, "HSRP received date updated");
              }}
              title="Recd Date"
            />
            <span className="status-pill locked">Fixed Pic in Vault</span>
          </div>
        </div>
      </div>
    </section>
  );
}
