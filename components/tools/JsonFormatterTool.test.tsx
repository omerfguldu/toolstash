import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { HistoryProvider } from "@/hooks/useHistory";
import { JsonFormatterTool } from "./JsonFormatterTool";

function renderWithProviders() {
  return render(
    <HistoryProvider>
      <JsonFormatterTool />
    </HistoryProvider>,
  );
}

// Mock dynamic CodeEditor since Monaco runs only in real DOM
vi.mock("@/components/CodeEditor", () => ({
  CodeEditor: ({
    value,
    onChange,
    ariaLabel,
  }: {
    value: string;
    onChange?: (v: string) => void;
    ariaLabel: string;
  }) => (
    <textarea
      data-testid={ariaLabel}
      value={value}
      onChange={(e) => onChange?.(e.target.value)}
    />
  ),
}));

beforeEach(() => {
  Object.assign(navigator, {
    clipboard: {
      writeText: vi.fn().mockResolvedValue(undefined),
    },
  });
});

describe("JsonFormatterTool", () => {
  it("renders with initial sample data and valid status", () => {
    renderWithProviders();

    expect(screen.getByText("JSON Suite")).toBeInTheDocument();
    expect(screen.getByText("Geçerli JSON")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Metin \/ Kod/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Ağaç Görünümü/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sıkıştır" })).toBeInTheDocument();
  });

  it("shows clean empty state and no error when cleared", () => {
    renderWithProviders();

    const clearButton = screen.getByRole("button", { name: "Temizle" });
    fireEvent.click(clearButton);

    // Should NOT show any invalid error
    expect(screen.queryByText("Geçersiz JSON")).not.toBeInTheDocument();
    expect(screen.queryByText("Sözdizimi Hatası (Syntax Error)")).not.toBeInTheDocument();

    // Should show clean empty state
    expect(screen.getByText("JSON Verisi Bekleniyor")).toBeInTheDocument();
    expect(screen.getByText("Bekleniyor")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Örnek Veri Yükle/ })).toBeInTheDocument();
  });

  it("restores sample JSON when 'Örnek Veri Yükle' is clicked from empty state", () => {
    renderWithProviders();

    // Clear
    fireEvent.click(screen.getByRole("button", { name: "Temizle" }));
    expect(screen.getByText("JSON Verisi Bekleniyor")).toBeInTheDocument();

    // Load sample
    fireEvent.click(screen.getByRole("button", { name: /Örnek Veri Yükle/ }));
    expect(screen.getByText("Geçerli JSON")).toBeInTheDocument();
    expect(screen.queryByText("JSON Verisi Bekleniyor")).not.toBeInTheDocument();
  });

  it("switches to Tree View and disables format/indent controls", () => {
    renderWithProviders();

    const treeBtn = screen.getByRole("button", { name: /Ağaç Görünümü/ });
    fireEvent.click(treeBtn);

    // Check tree output indicator
    expect(screen.getByText("AĞAÇ")).toBeInTheDocument();

    // Check tree keys are rendered
    expect(screen.getByText("name")).toBeInTheDocument();
    expect(screen.getByText("tools")).toBeInTheDocument();

    // In tree mode, format controls are disabled
    const minifyBtn = screen.getByRole("button", { name: "Sıkıştır" });
    expect(minifyBtn).toBeDisabled();
  });

  it("disables indentation buttons when 'Sıkıştır' is selected", () => {
    renderWithProviders();

    const minifyBtn = screen.getByRole("button", { name: "Sıkıştır" });
    fireEvent.click(minifyBtn);

    const tabIndentBtn = screen.getByRole("button", { name: "Tab" });
    expect(tabIndentBtn).toBeDisabled();

    const twoSpaceBtn = screen.getByRole("button", { name: "2 boşluk" });
    expect(twoSpaceBtn).toBeDisabled();
  });

  it("shows error alert with line/column when invalid JSON is typed", () => {
    renderWithProviders();

    const inputArea = screen.getByTestId("JSON girişi");
    fireEvent.change(inputArea, { target: { value: '{\n  "a": 1,\n  b: 2\n}' } });

    expect(screen.getByText("Geçersiz JSON")).toBeInTheDocument();
    expect(screen.getByText(/Satır 3/)).toBeInTheDocument();
  });

  it("copies output from output panel and shows appropriate tooltip in tree view", async () => {
    renderWithProviders();

    const copyBtn = screen.getByRole("button", { name: "Kopyala" });
    expect(copyBtn).toBeEnabled();

    fireEvent.click(copyBtn);
    expect(await screen.findByRole("button", { name: /Kopyalandı/ })).toBeInTheDocument();

    // In tree view, button is still available with clear title
    fireEvent.click(screen.getByRole("button", { name: /Ağaç Görünümü/ }));
    const treeCopyBtn = screen.getByRole("button", { name: /Kopyalandı|Kopyala/ });
    expect(treeCopyBtn).toBeEnabled();
    expect(treeCopyBtn).toHaveAttribute("title", "JSON çıktısını panoya kopyala");
  });

  it("loads JSON from file upload", async () => {
    renderWithProviders();

    const fileInput = screen.getByLabelText("Dosya seç") as HTMLInputElement;
    const file = new File(['{"fromFile": true}'], "test.json", { type: "application/json" });

    fireEvent.change(fileInput, { target: { files: [file] } });

    await vi.waitFor(() => {
      expect(screen.getByTestId("JSON girişi")).toHaveValue('{"fromFile": true}');
    });
  });

  it("downloads JSON output when Download button is clicked", () => {
    renderWithProviders();

    const createObjectURLMock = vi.fn().mockReturnValue("blob:mock-url");
    const revokeObjectURLMock = vi.fn();
    window.URL.createObjectURL = createObjectURLMock;
    window.URL.revokeObjectURL = revokeObjectURLMock;

    const downloadBtn = screen.getByRole("button", { name: "İndir" });
    expect(downloadBtn).toBeEnabled();

    fireEvent.click(downloadBtn);
    expect(createObjectURLMock).toHaveBeenCalled();
  });

  it("fetches JSON from URL and populates input", async () => {
    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => '{"fetched": 123}',
    } as Response);

    renderWithProviders();

    fireEvent.click(screen.getByRole("button", { name: "URL" }));

    const urlInput = screen.getByPlaceholderText("https://api.example.com/data.json");
    fireEvent.change(urlInput, { target: { value: "https://api.test/data.json" } });

    const fetchBtn = screen.getByRole("button", { name: "Getir" });
    fireEvent.click(fetchBtn);

    await vi.waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith("https://api.test/data.json");
      expect(screen.getByTestId("JSON girişi")).toHaveValue(
        JSON.stringify({ fetched: 123 }, null, 2),
      );
    });

    global.fetch = originalFetch;
  });

  it("handles drag & drop of JSON file", async () => {
    renderWithProviders();

    const editorContainer = screen.getByTestId("JSON girişi").parentElement!;
    const file = new File(['{"dropped": true}'], "dropped.json", { type: "application/json" });

    fireEvent.dragEnter(editorContainer, {
      dataTransfer: { files: [file], items: [{ kind: "file" }] },
    });
    expect(screen.getByText("JSON Dosyasını Buraya Bırakın")).toBeInTheDocument();

    fireEvent.drop(editorContainer, {
      dataTransfer: { files: [file] },
    });

    await vi.waitFor(() => {
      expect(screen.getByTestId("JSON girişi")).toHaveValue('{"dropped": true}');
    });
  });

  it("rejects non-JSON files and displays an error banner without modifying input", async () => {
    renderWithProviders();

    const fileInput = screen.getByLabelText("Dosya seç") as HTMLInputElement;
    const txtFile = new File(["not json data"], "document.txt", { type: "text/plain" });

    fireEvent.change(fileInput, { target: { files: [txtFile] } });

    expect(
      screen.getByText("Yalnızca .json uzantılı dosyalar desteklenmektedir."),
    ).toBeInTheDocument();

    // The editor content should NOT have changed to the txt file content
    expect(screen.getByTestId("JSON girişi")).not.toHaveValue("not json data");
  });

  it("sorts JSON keys A-Z and Z-A, and allows Undo (Geri Al)", () => {
    renderWithProviders();

    const inputArea = screen.getByTestId("JSON girişi");
    const original = '{\n  "m": 1,\n  "z": 2,\n  "a": 3\n}';
    fireEvent.change(inputArea, { target: { value: original } });

    // 1. Sort A-Z
    const sortAscBtn = screen.getByRole("button", { name: "A-Z" });
    fireEvent.click(sortAscBtn);

    expect(screen.getByTestId("JSON girişi")).toHaveValue(
      JSON.stringify({ a: 3, m: 1, z: 2 }, null, 2),
    );

    // 2. Undo A-Z sorting
    const undoBtn = screen.getAllByRole("button", { name: "Geri Al" })[0];
    fireEvent.click(undoBtn);
    expect(screen.getByTestId("JSON girişi")).toHaveValue(original);

    // 3. Sort Z-A
    const sortDescBtn = screen.getByRole("button", { name: "Z-A" });
    fireEvent.click(sortDescBtn);

    expect(screen.getByTestId("JSON girişi")).toHaveValue(
      JSON.stringify({ z: 2, m: 1, a: 3 }, null, 2),
    );
  });

  it("strips null and empty values when 'Boşları Sil' is clicked and allows Undo", () => {
    renderWithProviders();

    const inputArea = screen.getByTestId("JSON girişi");
    const original = '{\n  "keep": 1,\n  "nullVal": null,\n  "emptyStr": ""\n}';
    fireEvent.change(inputArea, { target: { value: original } });

    const stripBtn = screen.getByRole("button", { name: "Boşları Sil" });
    fireEvent.click(stripBtn);

    expect(screen.getByTestId("JSON girişi")).toHaveValue(
      JSON.stringify({ keep: 1 }, null, 2),
    );

    // Revert with Undo
    const undoBtn = screen.getAllByRole("button", { name: "Geri Al" })[0];
    fireEvent.click(undoBtn);
    expect(screen.getByTestId("JSON girişi")).toHaveValue(original);
  });

  it("shows detected repairs list and repairs syntax errors when 'Hemen Onar' is clicked, and allows Undo", () => {
    renderWithProviders();

    const inputArea = screen.getByTestId("JSON girişi");
    const broken = '{\n  name: "FnStack",\n  active: true,\n}';
    fireEvent.change(inputArea, { target: { value: broken } });

    // Should indicate syntax error
    expect(screen.getByText("Sözdizimi Hatası (Syntax Error)")).toBeInTheDocument();

    // Should display the auto-repair box and the list of detected repairs
    expect(screen.getByText(/Otomatik Onarılabilir/)).toBeInTheDocument();
    expect(screen.getByText("Tespit Edilen Düzenlemeler:")).toBeInTheDocument();
    expect(
      screen.getByText("Tırnaksız nesne anahtarları çift tırnak içine alındı"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Sondaki fazlalık virgüller silindi (trailing commas)"),
    ).toBeInTheDocument();

    // Click 'Hemen Onar'
    const fixBtn = screen.getByRole("button", { name: "Hemen Onar" });
    fireEvent.click(fixBtn);

    // After repair, JSON is valid
    expect(screen.getByText("Geçerli JSON")).toBeInTheDocument();
    expect(
      screen.getByText(/JSON başarıyla onarıldı/),
    ).toBeInTheDocument();
    expect(screen.getByTestId("JSON girişi")).toHaveValue(
      JSON.stringify({ name: "FnStack", active: true }, null, 2),
    );

    // Revert repair with Undo
    const undoBtn = screen.getAllByRole("button", { name: "Geri Al" })[0];
    fireEvent.click(undoBtn);
    expect(screen.getByTestId("JSON girişi")).toHaveValue(broken);
    expect(screen.getByText("Sözdizimi Hatası (Syntax Error)")).toBeInTheDocument();
  });

  it("switches to TypeScript view mode and generates interfaces", () => {
    renderWithProviders();

    const tsBtn = screen.getByRole("button", { name: /TypeScript/ });
    fireEvent.click(tsBtn);

    // TypeScript output editor should be visible
    const tsOutput = screen.getByTestId("TypeScript çıktısı") as HTMLTextAreaElement;
    expect(tsOutput).toBeInTheDocument();
    expect(tsOutput.value).toContain("export interface Root {");
    expect(tsOutput.value).toContain("tools: string[];");
    expect(screen.getByText("TS INTERFACE")).toBeInTheDocument();

    // Toggle to 'type'
    const typeBtn = screen.getByRole("button", { name: "type" });
    fireEvent.click(typeBtn);
    expect(tsOutput.value).toContain("export type Root = {");
    expect(screen.getByText("TS TYPE")).toBeInTheDocument();

    // Change root name
    const rootInput = screen.getByLabelText("Root tip adı");
    fireEvent.change(rootInput, { target: { value: "AppConfig" } });
    expect(tsOutput.value).toContain("export type AppConfig = {");

    // Toggle export keyword
    const exportBtn = screen.getByRole("button", { name: /export/ });
    fireEvent.click(exportBtn);
    expect(tsOutput.value).toContain("type AppConfig = {");
    expect(tsOutput.value).not.toContain("export type AppConfig");

    // Test copy in TS mode
    const copyBtn = screen.getByRole("button", { name: /Kopyala/ });
    fireEvent.click(copyBtn);
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      expect.stringContaining("type AppConfig = {"),
    );
  });

  it("renders fold and unfold controls in normal indented mode and allows toggling", () => {
    renderWithProviders();

    // Toolbar fold/unfold controls should be visible when not minified
    const unfoldBtns = screen.getAllByTitle("Çıktıdaki tüm blokları genişlet/aç");
    const foldBtns = screen.getAllByTitle("Çıktıdaki tüm blokları daralt/katla");

    expect(unfoldBtns.length).toBeGreaterThan(0);
    expect(foldBtns.length).toBeGreaterThan(0);

    fireEvent.click(unfoldBtns[0]);
    fireEvent.click(foldBtns[0]);

    // Input panel fold controls
    const inputUnfold = screen.getByLabelText("Girdideki tüm blokları genişlet");
    const inputFold = screen.getByLabelText("Girdideki tüm blokları daralt");
    fireEvent.click(inputUnfold);
    fireEvent.click(inputFold);
  });

  it("renders JSON stats bar with metrics and updates when input changes", () => {
    renderWithProviders();

    // Stats bar should be rendered with byte size and details trigger
    expect(screen.getByTestId("stats-details-trigger")).toBeInTheDocument();
    expect(screen.getByText(/krt/)).toBeInTheDocument();
    expect(screen.getByText(/düğüm/)).toBeInTheDocument();

    // Clear input -> shows waiting state
    const clearBtn = screen.getByRole("button", { name: "Temizle" });
    fireEvent.click(clearBtn);
    expect(screen.getByText(/Veri bekleniyor/)).toBeInTheDocument();
  });
});
