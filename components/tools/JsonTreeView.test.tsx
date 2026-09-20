import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { JsonTreeView } from "./JsonTreeView";

describe("JsonTreeView", () => {
  const sampleData = {
    name: "FnStack",
    tools: ["json", "yaml", "xml", "csv"],
    settings: {
      theme: "dark",
      debug: true,
      port: 3000,
      cache: null,
    },
    website: "https://example.com/logo.png",
  };

  beforeEach(() => {
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
  });

  it("renders tree nodes hierarchically with keys and type badges", () => {
    render(<JsonTreeView data={sampleData} />);

    // Root node
    expect(screen.getAllByText("$").length).toBeGreaterThan(0);
    expect(screen.getAllByText("object").length).toBeGreaterThan(0);

    // Keys
    expect(screen.getByText("name")).toBeInTheDocument();
    expect(screen.getByText("tools")).toBeInTheDocument();
    expect(screen.getByText("settings")).toBeInTheDocument();

    // Array items
    expect(screen.getByText("[0]")).toBeInTheDocument();
    expect(screen.getByText('"json"')).toBeInTheDocument();
    expect(screen.getByText("[3]")).toBeInTheDocument();
    expect(screen.getByText('"csv"')).toBeInTheDocument();

    // Primitives
    expect(screen.getByText("theme")).toBeInTheDocument();
    expect(screen.getByText('"dark"')).toBeInTheDocument();
    expect(screen.getByText("debug")).toBeInTheDocument();
    expect(screen.getByText("true")).toBeInTheDocument();
    expect(screen.getByText("3000")).toBeInTheDocument();
    expect(screen.getAllByText("null").length).toBeGreaterThan(0);
  });

  it("collapses and expands individual branches", () => {
    render(<JsonTreeView data={sampleData} />);

    // Initially tools array items are visible
    expect(screen.getByText("[0]")).toBeInTheDocument();
    expect(screen.getByText('"json"')).toBeInTheDocument();

    // Click collapse button on tools
    const toolsCollapseBtn = screen.getByRole("button", {
      name: "tools dalını daralt",
    });
    fireEvent.click(toolsCollapseBtn);

    // Tools array items should now be hidden
    expect(screen.queryByText("[0]")).not.toBeInTheDocument();
    expect(screen.queryByText('"json"')).not.toBeInTheDocument();

    // Click expand button on tools
    const toolsExpandBtn = screen.getByRole("button", {
      name: "tools dalını genişlet",
    });
    fireEvent.click(toolsExpandBtn);

    // Items are visible again
    expect(screen.getByText("[0]")).toBeInTheDocument();
    expect(screen.getByText('"json"')).toBeInTheDocument();
  });

  it("handles 'Tümünü Daralt' and 'Tümünü Genişlet'", () => {
    render(<JsonTreeView data={sampleData} />);

    // Click 'Tümünü Daralt'
    const collapseAllBtn = screen.getByRole("button", { name: "Tümünü Daralt" });
    fireEvent.click(collapseAllBtn);

    // Sub-branches (tools and settings) should be collapsed
    expect(screen.queryByText("[0]")).not.toBeInTheDocument();
    expect(screen.queryByText("theme")).not.toBeInTheDocument();

    // Click 'Tümünü Genişlet'
    const expandAllBtn = screen.getByRole("button", { name: "Tümünü Genişlet" });
    fireEvent.click(expandAllBtn);

    // Everything is expanded back
    expect(screen.getByText("[0]")).toBeInTheDocument();
    expect(screen.getByText("theme")).toBeInTheDocument();
  });

  it("copies JSONPath when copy button is clicked", () => {
    render(<JsonTreeView data={sampleData} />);

    // Find copy button for tools[0]
    const copyBtns = screen.getAllByTitle(/JSONPath Kopyala/);
    expect(copyBtns.length).toBeGreaterThan(0);

    const tools0Btn = copyBtns.find((b) =>
      b.getAttribute("title")?.includes("$.tools[0]"),
    );
    expect(tools0Btn).toBeDefined();

    if (tools0Btn) {
      fireEvent.click(tools0Btn);
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith("$.tools[0]");
    }
  });

  it("filters tree nodes by search query", () => {
    render(<JsonTreeView data={sampleData} />);

    const searchInput = screen.getByLabelText("Ağaçta ara");
    fireEvent.change(searchInput, { target: { value: "csv" } });

    // Matching item should be shown
    expect(screen.getByText('"csv"')).toBeInTheDocument();

    // Non-matching primitive item should be hidden
    expect(screen.queryByText("theme")).not.toBeInTheDocument();
  });
});
