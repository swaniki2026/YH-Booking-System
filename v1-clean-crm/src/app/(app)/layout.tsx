import { BRANCHES } from "@/lib/types";
import { ShellChrome } from "@/components/shell/chrome";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <ShellChrome branches={[...BRANCHES]}>{children}</ShellChrome>;
}
