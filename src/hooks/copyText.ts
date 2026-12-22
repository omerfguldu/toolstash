import { toast } from "@/components/ui/toast";

/** Copies and says whether it worked */
export async function copyText(text: string, messages: { copied: string; blocked: string }) {
  try {
    await navigator.clipboard.writeText(text);
    toast.add({ title: messages.copied, type: "success" });
  } catch {
    toast.add({ title: messages.blocked, type: "warning" });
  }
}
