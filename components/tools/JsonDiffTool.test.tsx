import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { JsonDiffTool } from "./JsonDiffTool";

// Mock dynamic CodeDiffEditor since Monaco runs only in real browser DOM
vi.mock("@/components/CodeDiffEditor", () => ({
  CodeDiffEditor: ({
    original,
    modified,
    onOriginalChange,
    onModifiedChange,
  }: {
    original: string;
    modified: string;
    onOriginalChange?: (val: string) => void;
    onModifiedChange?: (val: string) => void;
  }) => (
    <div data-testid="diff-editor-mock">
      <textarea
        data-testid="original-editor"
        value={original}
        onChange={(e) => onOriginalChange?.(e.target.value)}
      />
      <textarea
        data-testid="modified-editor"
        value={modified}
        onChange={(e) => onModifiedChange?.(e.target.value)}
      />
    </div>
  ),
}));

describe("JsonDiffTool", () => {
  beforeEach(() => {
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
  });

  it("renders with initial sample data and tools", async () => {
    render(<JsonDiffTool />);

    expect(screen.getByRole("heading", { name: "JSON Karşılaştırıcı" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Yer Değiştir/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Akıllı Sırala/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Yan Yana" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Satır İçi" })).toBeInTheDocument();
    expect(await screen.findByTestId("diff-editor-mock")).toBeInTheDocument();
  });

  it("swaps original and modified contents on Swap click and allows Undo", async () => {
    render(<JsonDiffTool />);

    const origArea = (await screen.findByTestId("original-editor")) as HTMLTextAreaElement;
    const modArea = (await screen.findByTestId("modified-editor")) as HTMLTextAreaElement;

    const initialOrig = origArea.value;
    const initialMod = modArea.value;

    const swapBtn = screen.getByRole("button", { name: /Yer Değiştir/ });
    fireEvent.click(swapBtn);

    // Values should be swapped
    expect(origArea.value).toBe(initialMod);
    expect(modArea.value).toBe(initialOrig);

    // Undo should be available (banner and toolbar)
    const undoBtns = screen.getAllByRole("button", { name: /Geri Al/ });
    expect(undoBtns.length).toBeGreaterThan(0);

    fireEvent.click(undoBtns[0]);
    expect(origArea.value).toBe(initialOrig);
    expect(modArea.value).toBe(initialMod);
  });

  it("normalizes and sorts keys A-Z when 'Akıllı Sırala' is clicked", async () => {
    render(<JsonDiffTool />);

    const sortBtn = screen.getByRole("button", { name: /Akıllı Sırala/ });
    fireEvent.click(sortBtn);

    const origArea = (await screen.findByTestId("original-editor")) as HTMLTextAreaElement;
    expect(origArea.value).toContain('"active": true');
  });

  it("shows identical notification when both sides have the same JSON", async () => {
    render(<JsonDiffTool />);

    // Load sample
    const loadSampleBtn = screen.getByRole("button", { name: "Örnekleri Yükle" });
    fireEvent.click(loadSampleBtn);

    const origArea = (await screen.findByTestId("original-editor")) as HTMLTextAreaElement;
    const modArea = (await screen.findByTestId("modified-editor")) as HTMLTextAreaElement;

    // Set modified equal to original
    fireEvent.change(modArea, { target: { value: origArea.value } });

    // Both are identical JSON
    expect(await screen.findByText("JSON Verileri Birebir Aynı")).toBeInTheDocument();
  });

  it("toggles view mode between Yan Yana and Satır İçi", () => {
    render(<JsonDiffTool />);

    const inlineBtn = screen.getByRole("button", { name: "Satır İçi" });
    const sideBySideBtn = screen.getByRole("button", { name: "Yan Yana" });

    fireEvent.click(inlineBtn);
    fireEvent.click(sideBySideBtn);
  });
});
