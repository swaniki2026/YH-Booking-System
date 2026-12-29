"use client";

import { saveDocumentRules } from "@/app/actions/admin";

export function DocumentRulesTable({ rules }: { rules: { category: string; size_limit_kb: number; allowed_formats: string; compress: boolean; mandatory: boolean }[] }) {
  return (
    <form action={saveDocumentRules}>
      <div className="tablewrap"><table><thead><tr><th>Document type</th><th>Formats</th><th>Size limit</th><th>Compress</th><th>Mandatory</th></tr></thead><tbody>
        {rules.map((r) => <tr key={r.category} className="row-done">
          <td><input type="hidden" name="category" value={r.category} /><b>{r.category}</b></td>
          <td>{r.allowed_formats}</td>
          <td><select name={`limit_${r.category}`} defaultValue={r.size_limit_kb} className="slaInput !w-[90px]"><option value={200}>200 KB</option><option value={250}>250 KB</option></select></td>
          <td>{r.compress ? "Yes" : "No"}</td>
          <td>{r.mandatory ? "Yes" : "No"}</td>
        </tr>)}
      </tbody></table></div>
      <div className="mt-3"><button className="btn primary">Save document rules</button></div>
    </form>
  );
}
