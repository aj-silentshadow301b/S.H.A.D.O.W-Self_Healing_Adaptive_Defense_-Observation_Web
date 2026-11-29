import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";

test("inspect a link, confirm a recovery step, and export matching evidence", async ({
  page,
  baseURL,
}, info) => {
  const external: string[] = [];
  page.on("request", (req) => {
    if (!req.url().startsWith(baseURL!) && !req.url().startsWith("blob:"))
      external.push(req.url());
  });
  await page.goto("/");
  await expect(page.getByText("Engine online")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByText("No inspection yet")).toBeVisible();
  await expect(page.getByRole("link", { name: "Portfolio" })).toHaveAttribute(
    "href",
    "https://alwinjo-silentshadow-portfolio.pages.dev",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Open link analyzer" }).click();
  const eye = page.locator(".hero-eye-art > svg");
  await expect(eye).toHaveAttribute("viewBox", "0 0 520 220");
  await expect(eye.locator("text")).toHaveText(["0xA7", "{01}", "101"]);
  await expect(page.getByText("Awaiting analysis")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: info.outputPath("console.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Short link", exact: true }).click();
  await expect(page.getByLabel("Target URL")).toHaveValue(
    "https://bit.ly/example",
  );
  await page
    .getByLabel("Target URL")
    .fill("https://bit.ly/example?ref=private-query");
  const response = page.waitForResponse((r) =>
    r.url().endsWith("/api/v1/analyze"),
  );
  await page.getByRole("button", { name: "Analyze link" }).click();
  const result = await (await response).json();
  await expect(page.locator(".finding-row")).toHaveCount(7);
  await page.getByRole("button", { name: "Unknown 1" }).click();
  await expect(page.locator(".finding-row")).toHaveCount(1);
  await page.locator(".finding-row summary").click();
  await expect(
    page.getByText("bit.ly is on the built-in shortener list."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open recovery guide" }).click();
  await page.getByRole("checkbox", { name: /Close the page/ }).check();
  await page.getByRole("button", { name: "Close recovery guide" }).click();
  const mobileMenu = page.getByRole("button", { name: "Open navigation" });
  if (await mobileMenu.isVisible()) {
    const closeMenu = page.getByRole("button", { name: "Close menu" });
    await mobileMenu.click();
    await expect(closeMenu).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(mobileMenu).toBeFocused();
    await expect(mobileMenu).toHaveAttribute("aria-expanded", "false");
    await mobileMenu.click();
  }
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await expect(page.getByText("1 of 6 steps confirmed")).toBeVisible();
  await expect(
    page.locator(".dashboard-metric").filter({ hasText: "Inconclusive" }),
  ).toContainText("1");
  await expect(page.locator(".dashboard-artifact")).toHaveText(result.artifact);
  await expect(page.locator(".dashboard-outcomes .unknown")).toBeVisible();
  await page.getByRole("button", { name: "View evidence report" }).click();
  await expect(page.locator(".report")).toContainText(result.artifact);
  await expect(page.locator(".report")).not.toContainText("private-query");
  for (const type of ["JSON", "PDF"]) {
    const pending = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download " + type }).click();
    const download = await pending;
    expect(download.suggestedFilename()).toBe(
      "shadow-" + result.report_id + "." + type.toLowerCase(),
    );
    const path = (await download.path())!;
    if (type === "JSON") {
      const exported = JSON.parse(await readFile(path, "utf8"));
      expect(exported.findings).toEqual(result.findings);
      expect(exported.summary).toBe(result.summary);
      expect(
        exported.recovery.steps
          .filter((s: { confirmed: boolean }) => s.confirmed)
          .map((s: { id: string }) => s.id),
      ).toEqual(["close"]);
    } else {
      const text = execFileSync("pdftotext", ["-layout", path, "-"], {
        encoding: "utf8",
      }).replace(/\s+/g, " ");
      expect(text).toContain(result.report_id);
      expect(text).toContain("Confirmed / Close the page");
      expect(text).not.toContain("private-query");
      for (const finding of result.findings) {
        for (const field of [
          "check_id",
          "evidence",
          "explanation",
          "limitations",
        ])
          expect(text).toContain(finding[field]);
      }
    }
  }
  await page.reload();
  await expect(
    page.getByText("Your report starts with a link check"),
  ).toBeVisible();
  expect(external).toEqual([]);
});
