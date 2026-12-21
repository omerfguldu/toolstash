import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { JsonSuite } from "@/components/tools/json-suite/JsonSuite";

const geist = Geist({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "JSON Suite",
  description:
    "JSON biçimlendirme, doğrulama, onarma ve analiz — dönüşüm aksiyonları, ağaç/tablo görünümü, YAML/CSV çıktısı ve TypeScript/Zod/Go tip üretimi.",
};

export default function JsonFormatterPage() {
  return <JsonSuite fontClassName={geist.className} />;
}
