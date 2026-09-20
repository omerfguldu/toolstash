import type { Metadata } from "next";
import { JsonDiffTool } from "@/components/tools/JsonDiffTool";

export const metadata: Metadata = {
  title: "JSON Karşılaştırıcı",
  description:
    "İki JSON verisi veya API yanıtı arasındaki semantik, yapısal ve karakter düzeyindeki farkları anında karşılaştırın.",
};

export default function JsonDiffPage() {
  return (
    <main>
      <JsonDiffTool />
    </main>
  );
}
