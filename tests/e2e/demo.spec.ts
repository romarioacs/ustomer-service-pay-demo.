import { test, expect } from "@playwright/test";

test("login CSM y validar flujo de hard-stop", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/login");

  await page.getByLabel("Email").fill("alan.csm@demo.local");
  await page.getByLabel("Contraseña").fill("demo123");
  await page.getByRole("button", { name: "Entrar a Customer Service Pay" }).click();

  await expect(page.getByText("Prosegur Pay · Customer Service Pay")).toBeVisible();

  await page.getByRole("button", { name: "Casos" }).click();
  await page.getByText("C-001").first().click();

  await expect(page.getByText("Clínica Aurora").nth(1)).toBeVisible();
  await expect(page.getByText("KYC aprobado").first()).toBeVisible();
  await expect(page.getByText("Bloqueado").nth(1)).toBeVisible();
});

test("presentation mode + tour + one-pager", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/login");

  await page.getByLabel("Email").fill("director.sup@demo.local");
  await page.getByLabel("Contraseña").fill("demo123");
  await page.getByRole("button", { name: "Entrar a Customer Service Pay" }).click();

  await expect(page).toHaveURL(/dashboard/);
  await page.getByText("Modo Presentación").first().click();
  await expect(page.getByText("Modo Presentación activo")).toBeVisible();

  await page.getByRole("button", { name: "Reproducir recorrido" }).click();
  await expect(page.getByText("Paso 1 / 11")).toBeVisible();
  await page.getByRole("button", { name: "Siguiente" }).click();
  await expect(page.getByText("Paso 2 / 11")).toBeVisible();
  await page.getByRole("button", { name: "Salir" }).nth(1).click();

  await page.goto("/one-pager");
  await expect(page.getByText("Executive One-Pager")).toBeVisible();
});
