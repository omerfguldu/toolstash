import { toast } from "@/components/ui/toast";

/** Copies, says whether it worked and resolves to the same answer */
export async function copyText(text: string, messages: { copied: string; blocked: string }) {
  try {
    await navigator.clipboard.writeText(text);
    toast.add({ title: messages.copied, type: "success" });
    return true;
  } catch {
    toast.add({ title: messages.blocked, type: "warning" });
    return false;
  }
}
