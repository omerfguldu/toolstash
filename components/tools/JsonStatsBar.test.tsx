import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { JsonStatsBar } from "./JsonStatsBar";
import type { JsonStats } from "@/lib/json";

const SAMPLE_STATS: JsonStats = {
  byteSize: 120,
  charCount: 120,
  lineCount: 8,
  minifiedSize: 75,
  formattedSize: 120,
  savingsBytes: 45,
  savingsPercent: 38,
  totalNodes: 12,
  totalKeys: 5,
  objectCount: 2,
  arrayCount: 2,
  stringCount: 6,
  numberCount: 1,
  booleanCount: 1,
  nullCount: 0,
  maxDepth: 3,
};

describe("JsonStatsBar", () => {
  beforeEach(() => {
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
  });

  it("renders empty state correctly", () => {
    render(
      <JsonStatsBar
        stats={{
          byteSize: 0,
          charCount: 0,
          lineCount: 0,
          totalNodes: 0,
          totalKeys: 0,
          objectCount: 0,
          arrayCount: 0,
          stringCount: 0,
          numberCount: 0,
          booleanCount: 0,
          nullCount: 0,
          maxDepth: 0,
        }}
        isValid={false}
        isEmpty={true}
      />,
    );

    expect(screen.getByText(/Veri bekleniyor/)).toBeInTheDocument();
  });

  it("renders syntax error state for invalid input", () => {
    render(
      <JsonStatsBar
        stats={{
          byteSize: 50,
          charCount: 50,
          lineCount: 3,
          totalNodes: 0,
          totalKeys: 0,
          objectCount: 0,
          arrayCount: 0,
          stringCount: 0,
          numberCount: 0,
          booleanCount: 0,
          nullCount: 0,
          maxDepth: 0,
        }}
        isValid={false}
        isEmpty={false}
      />,
    );

    expect(screen.getByText("Sözdizimi hatası")).toBeInTheDocument();
    expect(screen.getByText(/50 B/)).toBeInTheDocument();
  });

  it("renders metrics, savings badge, and structural details when valid", () => {
    render(
      <JsonStatsBar
        stats={SAMPLE_STATS}
        isValid={true}
        isEmpty={false}
      />,
    );

    expect(screen.getByText(/120 B/)).toBeInTheDocument();
    expect(screen.getByTestId("stats-savings-badge")).toHaveTextContent("-%38 tasarruf");
    expect(screen.getByText("12")).toBeInTheDocument(); // 12 düğüm
    expect(screen.getByText("3")).toBeInTheDocument(); // 3 seviye derinlik
    expect(screen.getByRole("button", { name: /Detaylı Analiz/ })).toBeInTheDocument();
  });

  it("opens popover on click and allows copying the report", async () => {
    render(
      <JsonStatsBar
        stats={SAMPLE_STATS}
        isValid={true}
        isEmpty={false}
      />,
    );

    const trigger = screen.getByTestId("stats-details-trigger");
    fireEvent.click(trigger);

    expect(await screen.findByText("JSON Veri Analizi & Dağılımı")).toBeInTheDocument();
    expect(screen.getByTestId("type-distribution-bar")).toBeInTheDocument();
    expect(screen.getByText("Boyut Kıyaslaması")).toBeInTheDocument();

    const copyBtn = screen.getByRole("button", { name: /İstatistik Raporunu Kopyala/ });
    fireEvent.click(copyBtn);

    expect(navigator.clipboard.writeText).toHaveBeenCalled();
    expect(await screen.findByText("Rapor Kopyalandı!")).toBeInTheDocument();
  });
});
