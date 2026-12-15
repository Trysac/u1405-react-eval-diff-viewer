import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../src/App";
import { sampleBase, sampleHead } from "../src/runs";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("App", () => {
  it("loads samples, shows counts and filters", () => {
    render(<App />);
    expect(screen.getByText("Load two runs to compare them.")).toBeTruthy();
    fireEvent.click(screen.getByText("Load sample runs"));
    expect(screen.getByText("improved: 1")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("Total cost delta");
    fireEvent.click(screen.getByLabelText("regressed"));
    expect(screen.getAllByRole("row")).toHaveLength(2);
    fireEvent.click(screen.getByLabelText("regressed"));
    fireEvent.change(screen.getByLabelText("Tag"), { target: { value: "summary" } });
    expect(screen.getAllByRole("row")).toHaveLength(2);
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "zzz" } });
    expect(screen.getAllByRole("row")).toHaveLength(1);
  });

  it("loads files, shows errors", async () => {
    render(<App />);
    const bad = new File(["{"], "a.json");
    fireEvent.change(screen.getByLabelText("Base run file"), { target: { files: [bad] } });
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("not valid JSON"));
    fireEvent.change(screen.getByLabelText("Base run file"), {
      target: { files: [new File([sampleBase], "b.json")] },
    });
    fireEvent.change(screen.getByLabelText("Head run file"), {
      target: { files: [new File([sampleHead], "h.json")] },
    });
    await waitFor(() => expect(screen.getByText("prompt-v1 vs prompt-v2")).toBeTruthy());
  });

  it("loads by drop and URL", async () => {
    render(<App />);
    const fs = screen.getByText("Base run").closest("fieldset") as HTMLElement;
    fireEvent.dragOver(fs);
    fireEvent.drop(fs, { dataTransfer: { files: [new File([sampleBase], "b.json")] } });
    fireEvent.drop(fs, { dataTransfer: { files: [] } });
    vi.stubGlobal("fetch", async () => new Response(sampleHead));
    fireEvent.change(screen.getByLabelText("Head run URL"), {
      target: { value: "http://x/h.json" },
    });
    fireEvent.click(screen.getByText("Load Head run URL"));
    await waitFor(() => expect(screen.getByText("prompt-v1 vs prompt-v2")).toBeTruthy());
    vi.stubGlobal("fetch", async () => new Response("no", { status: 500 }));
    fireEvent.click(screen.getByText("Load Head run URL"));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("status 500"));
  });
});
