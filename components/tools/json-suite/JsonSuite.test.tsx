import { act, createEvent, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FocusModeProvider } from "@/hooks/useFocusMode";
import { HistoryProvider } from "@/hooks/useHistory";
import { JsonSuite } from "./JsonSuite";

function setup() {
  return render(
    <HistoryProvider>
      <FocusModeProvider>
        <JsonSuite />
      </FocusModeProvider>
    </HistoryProvider>,
  );
}

const editor = () => screen.getByLabelText("JSON girişi") as HTMLTextAreaElement;
const type = (value: string) => fireEvent.change(editor(), { target: { value } });
const output = () => screen.getByRole("tablist").closest("section") as HTMLElement;
const actions = () => screen.getByText("Aksiyonlar").closest("section") as HTMLElement;

beforeEach(() => {
  Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
});

describe("JsonSuite", () => {
  it("starts with the sample and every action switched off", () => {
    setup();
    expect(screen.getByRole("heading", { level: 1, name: "JSON Suite" })).toBeInTheDocument();
    expect(screen.getByText("Geçerli JSON")).toBeInTheDocument();
    expect(within(actions()).queryByTitle("Aktif aksiyon sayısı")).not.toBeInTheDocument();
    const out = output().textContent ?? "";
    expect(out).toContain("ghp_9fA2kLx81QzT");
    expect(out).not.toContain("dönüşüm");
    expect(screen.queryByRole("button", { name: /Geri Al/ })).not.toBeInTheDocument();
  });

  it("toggling an action never touches the input, needs no undo, and is logged to the global history", () => {
    localStorage.removeItem("fnstack-history");
    setup();
    const raw = editor().value;
    fireEvent.click(within(actions()).getByRole("button", { name: /Maskele/ }));
    expect(output().textContent).toContain('"apiToken": "***"');
    expect(within(actions()).getByRole("button", { name: /Maskele/ })).toHaveTextContent("1 alan");
    expect(editor().value).toBe(raw);
    expect(screen.queryByRole("button", { name: /Geri Al/ })).not.toBeInTheDocument();
    expect(localStorage.getItem("fnstack-history")).toContain("Maskele açıldı");

    fireEvent.click(within(actions()).getByTitle("Tüm aksiyonları kapat"));
    expect(output().textContent).toContain("ghp_9fA2kLx81QzT");
  });

  it("shows the error card for invalid JSON and repairs it", () => {
    setup();
    type("{\n  name: 'Toolstash',\n}");
    expect(screen.getByText("Geçersiz JSON — Satır 2, Sütun 3")).toBeInTheDocument();
    expect(screen.getByText("Anahtarlar çift tırnak içinde olmalı")).toBeInTheDocument();
    expect(screen.getByText("3 sorun otomatik onarılabilir")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Hemen Onar/ }));
    expect(editor().value).toBe('{\n  "name": "Toolstash"\n}');
    expect(screen.getByText("Geçerli JSON")).toBeInTheDocument();

    const undo = screen.getByRole("button", { name: /Geri Al · Tamir Et/ });
    fireEvent.click(undo);
    expect(editor().value).toBe("{\n  name: 'Toolstash',\n}");
    expect(screen.getByText("Tamir Et geri alındı")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Yeniden uygula · Tamir Et/ }));
    expect(editor().value).toBe('{\n  "name": "Toolstash"\n}');
  });

  it("the error card and the Tamir Et button always agree on what is fixable", () => {
    setup();
    // A comment used to be fixable by the button but not offered by the card.
    type('{\n  "a": 1 // yorum\n}');
    expect(screen.getByText("1 sorun otomatik onarılabilir")).toBeInTheDocument();
    expect(within(actions()).getByRole("button", { name: /Tamir Et/ })).toHaveTextContent("1");
    fireEvent.click(screen.getByRole("button", { name: /Hemen Onar/ }));
    expect(editor().value).toBe('{\n  "a": 1\n}');

    // An apostrophe inside a string used to be listed as fixable and then fail.
    type(`{"msg": "don't", b: 'x'}`);
    expect(screen.getByText("2 sorun otomatik onarılabilir")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Hemen Onar/ }));
    expect(JSON.parse(editor().value)).toEqual({ msg: "don't", b: "x" });

    // Truly unfixable: no card button, no badge, and a clear explanation.
    type("{ a: }");
    expect(screen.queryByRole("button", { name: /Hemen Onar/ })).not.toBeInTheDocument();
    expect(screen.getByText(/Otomatik onarılabilir bir kalıp bulunamadı/)).toBeInTheDocument();
    const tamir = within(actions()).getByRole("button", { name: /Tamir Et/ });
    expect(tamir).toHaveAttribute("title", expect.stringContaining("Otomatik onarılamıyor"));
    expect(tamir).not.toHaveTextContent(/\d/);
  });

  it("keeps hand-typed text safe: undo swaps instead of overwriting, and typing never clears the backup", () => {
    setup();
    fireEvent.click(within(actions()).getByRole("button", { name: "Biçimlendir" }));
    const formatted = editor().value;
    type('{"elle": "yazdığım veri"}');
    fireEvent.click(screen.getByRole("button", { name: /Geri Al · Biçimlendir/ }));
    expect(editor().value).toContain("ghp_9fA2kLx81QzT");
    fireEvent.click(screen.getByRole("button", { name: /Yeniden uygula · Biçimlendir/ }));
    expect(editor().value).toBe('{"elle": "yazdığım veri"}');
    expect(formatted).not.toBe(editor().value);
  });

  it("only the newest in-place operation is kept as the backup", () => {
    setup();
    fireEvent.click(within(actions()).getByRole("button", { name: "Biçimlendir" }));
    fireEvent.click(screen.getByRole("button", { name: "Girişi temizle" }));
    expect(screen.getByRole("button", { name: /Geri Al · Temizle/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Geri Al · Temizle/ }));
    expect(editor().value.startsWith('{\n  "name"')).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /Yeniden uygula · Temizle/ }));
    expect(editor().value).toBe("");
  });

  it("the first keystroke on a transformed input makes it permanent but can be undone", () => {
    setup();
    fireEvent.click(within(actions()).getByRole("button", { name: /Maskele/ }));
    fireEvent.click(within(actions()).getByRole("button", { name: "Giriş" }));
    expect(editor().value).toContain('"***"');
    type(editor().value + " ");
    expect(screen.getByText(/Aksiyonlar girişe işlendi/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Geri Al · Aksiyonlar/ }));
    expect(within(actions()).getByTitle("Aktif aksiyon sayısı")).toHaveTextContent("1");
    expect(screen.getByText(/1 aksiyon girişte uygulanıyor/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ham hali" }));
    expect(editor().value).toContain("ghp_9fA2kLx81QzT");
  });

  it("applies actions to the input when the target is 'Giriş' and can make them permanent", () => {
    setup();
    fireEvent.click(within(actions()).getByRole("button", { name: /A → Z/ }));
    fireEvent.click(within(actions()).getByRole("button", { name: "Giriş" }));
    expect(screen.getByText("1 aksiyon girişte uygulanıyor · düzenlerseniz kalıcı olur")).toBeInTheDocument();
    expect(editor().value.startsWith('{\n  "active": true,')).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Kalıcı yap" }));
    expect(screen.queryByTitle("Aktif aksiyon sayısı")).not.toBeInTheDocument();
    expect(editor().value.startsWith('{\n  "active": true,')).toBe(true);
  });

  it("switches output views: table, YAML and generated types", () => {
    setup();
    fireEvent.click(screen.getByRole("tab", { name: /Tablo/ }));
    expect(within(output()).getByText("$.releases")).toBeInTheDocument();
    expect(within(output()).getByText("downloads")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Kod/ }));
    fireEvent.click(screen.getByRole("button", { name: "YAML" }));
    expect(output().textContent).toContain("YAML ·");

    fireEvent.click(screen.getByRole("tab", { name: /Tipler/ }));
    fireEvent.click(screen.getByRole("button", { name: "Zod" }));
    expect(output().textContent).toContain('import { z } from "zod";');
    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(output().textContent).toContain("package main");
    expect(screen.queryByText("export")).not.toBeInTheDocument();
  });

  it("clears to the empty state and reloads the sample", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Girişi temizle" }));
    expect(screen.getByText("JSON yapıştırın veya dosya bırakın")).toBeInTheDocument();
    expect(screen.getByText("Çıktı burada görünecek")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Örnek Yükle" }));
    expect(editor().value).toContain("Toolstash");
  });

  it("opens the schema modal and enters/exits focus mode", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: /Schema Üret/ }));
    expect(screen.getByText("Draft 7 · mevcut yapıdan türetildi")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Kapat" }).at(-1)!);
    expect(screen.queryByText("Draft 7 · mevcut yapıdan türetildi")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Tam Ekran/ }));
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Daralt/ }));
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
  });

  it("each editor can go full screen on its own, hiding the other panels, and Escape brings everything back", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Giriş tam ekran" }));
    expect(screen.getByLabelText("JSON girişi")).toBeInTheDocument();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
    expect(screen.queryByText("Aksiyonlar")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Giriş tam ekranından çık" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("tablist")).toBeInTheDocument();
    expect(screen.getByText("Aksiyonlar")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Çıktı tam ekran" }));
    expect(screen.getByRole("tablist")).toBeInTheDocument();
    expect(screen.queryByLabelText("JSON girişi")).not.toBeInTheDocument();
    expect(screen.queryByText("Aksiyonlar")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Çıktı tam ekranından çık" }));
    expect(screen.getByLabelText("JSON girişi")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();

    // the generic full screen still shows all three panels
    fireEvent.click(screen.getByRole("button", { name: /Tam Ekran/ }));
    expect(screen.getByLabelText("JSON girişi")).toBeInTheDocument();
    expect(screen.getByText("Aksiyonlar")).toBeInTheDocument();
    expect(screen.getByRole("tablist")).toBeInTheDocument();
  });

  it("schema modal is a real dialog: focus moves in, Tab stays inside, Escape closes and focus returns", () => {
    setup();
    const opener = screen.getByRole("button", { name: /Schema Üret/ });
    opener.focus();
    fireEvent.click(opener);
    const dialog = screen.getByRole("dialog", { name: "JSON Schema" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveFocus();

    const buttons = within(dialog).getAllByRole("button");
    const last = buttons.at(-1)!;
    last.focus();
    const tab = new KeyboardEvent("keydown", { key: "Tab", cancelable: true, bubbles: true });
    act(() => {
      window.dispatchEvent(tab);
    });
    expect(tab.defaultPrevented).toBe(true);
    expect(buttons[0]).toHaveFocus();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it("leaves Ctrl+Z to the browser so typing keeps its native undo", () => {
    setup();
    fireEvent.click(within(actions()).getByRole("button", { name: /Boşları sil/ }));
    const event = new KeyboardEvent("keydown", { key: "z", ctrlKey: true, cancelable: true, bubbles: true });
    act(() => {
      editor().dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(false);
    expect(output().textContent).not.toContain('"sponsor"');
  });

  it("statistics always describe the source document, whichever side the actions are applied to", () => {
    setup();
    const statsRow = () => screen.getByText("Boyut").parentElement!.textContent!.replace(/\s+/g, " ");
    const footerSize = () => screen.getByText(/satır · \d/).textContent!;
    const before = statsRow();
    const footerBefore = footerSize();
    expect(before).toMatch(/^Boyut\d+ B\d+ B−%\d+$|^Boyut 5\d\d B/);

    fireEvent.click(within(actions()).getByRole("button", { name: /Düzleştir/ }));
    fireEvent.click(within(actions()).getByRole("button", { name: "Giriş" }));
    expect(statsRow()).toBe(before);
    // the editor footer, however, measures what the editor now holds
    expect(footerSize()).not.toBe(footerBefore);

    fireEvent.click(within(actions()).getByRole("button", { name: "İkisi" }));
    expect(statsRow()).toBe(before);
  });

  it("handles drag and drop without ever navigating away from the work", async () => {
    setup();
    const file = new File(['{"dropped": true}'], "d.json", { type: "application/json" });
    const filesDrag = { types: ["Files"], files: [file] };
    const panel = editor().closest("section") as HTMLElement;

    // file dropped on the panel loads into the editor
    const onPanel = createEvent.drop(panel, { dataTransfer: filesDrag });
    fireEvent(panel, onPanel);
    expect(onPanel.defaultPrevented).toBe(true);
    await waitFor(() => expect(editor().value).toBe('{"dropped": true}'));

    // a file dropped anywhere else on the page is neutralised instead of opening in the tab
    const outside = createEvent.drop(document.body, { dataTransfer: filesDrag });
    fireEvent(document.body, outside);
    expect(outside.defaultPrevented).toBe(true);
    const outsideOver = createEvent.dragOver(document.body, { dataTransfer: filesDrag });
    fireEvent(document.body, outsideOver);
    expect(outsideOver.defaultPrevented).toBe(true);

    // dragging plain text inside the editor is left to the browser (so text can be moved around)
    const textDrop = createEvent.drop(editor(), { dataTransfer: { types: ["text/plain"], files: [] } });
    fireEvent(editor(), textDrop);
    expect(textDrop.defaultPrevented).toBe(false);
    const textOver = createEvent.dragOver(editor(), { dataTransfer: { types: ["text/plain"], files: [] } });
    fireEvent(editor(), textOver);
    expect(textOver.defaultPrevented).toBe(false);
  });

  it("copies the current output and logs what was copied, never its content", async () => {
    localStorage.removeItem("fnstack-history");
    setup();
    fireEvent.click(within(output()).getByRole("button", { name: /Kopyala/ }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(expect.stringContaining("ghp_9fA2kLx81QzT"));
    expect(await within(output()).findByRole("button", { name: /Kopyalandı/ })).toBeInTheDocument();
    const log = localStorage.getItem("fnstack-history") ?? "";
    expect(log).toMatch(/Kopyalandı: JSON · [\d.]+ (B|KB)/);
    expect(log).not.toContain("ghp_9fA2kLx81QzT");
  });

  it("says so when the clipboard refuses, instead of pretending it copied", async () => {
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
    document.execCommand = vi.fn().mockReturnValue(false);
    localStorage.removeItem("fnstack-history");
    setup();
    fireEvent.click(within(output()).getByRole("button", { name: /Kopyala/ }));
    expect(await within(output()).findByRole("button", { name: /Kopyalanamadı/ })).toBeInTheDocument();
    expect(within(output()).queryByRole("button", { name: /Kopyalandı/ })).not.toBeInTheDocument();
    expect(localStorage.getItem("fnstack-history") ?? "").not.toContain("Kopyalandı");
  });

  it("has nothing to copy or download in the table view of data without a table", async () => {
    localStorage.removeItem("fnstack-history");
    setup();
    type('{"a": 1}');
    fireEvent.click(within(output()).getByRole("tab", { name: "Tablo" }));
    fireEvent.click(within(output()).getByRole("button", { name: /Kopyala/ }));
    fireEvent.click(within(output()).getByRole("button", { name: "İndir" }));
    await act(async () => {});
    expect(navigator.clipboard.writeText).not.toHaveBeenCalled();
    expect(within(output()).queryByRole("button", { name: /Kopyalandı/ })).not.toBeInTheDocument();
    expect(localStorage.getItem("fnstack-history") ?? "").not.toContain("İndirildi");
  });
});
