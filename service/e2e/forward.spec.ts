import { test, expect, request as pwRequest } from "@playwright/test";

const ORG = `E2E Co ${Date.now().toString(36)}`;
const EMAIL = `e2e-${Date.now().toString(36)}@test.dev`;
const PASS = "e2e-password-123";

test.describe.serial("console journey", () => {
  test("signup → briefing → demo data → audit → approvals → roi → graph", async ({
    page,
  }) => {
    await page.goto("/signup");
    await page.fill("#company", ORG);
    await page.fill("#name", "E2E User");
    await page.fill("#email", EMAIL);
    await page.fill("#password", PASS);
    await page.getByRole("button", { name: "Criar conta" }).click();
    await page.waitForURL("**/app/onboarding", { timeout: 30000 });

    await page.fill("#companyName", ORG);
    await page.fill("#pains", "triagem manual e pedidos perdidos");
    await page.getByRole("button", { name: "Continuar" }).click();
    await page
      .getByRole("button", { name: "Usar dados de demonstração" })
      .click();
    await page.getByRole("button", { name: "Ir para a visão geral" }).click();
    await page.waitForURL("**/app", { timeout: 20000 });

    await page.getByRole("button", { name: "Iniciar auditoria" }).click();
    await page.waitForURL("**/app/runs/**", { timeout: 120000 });
    await expect(page.getByText("awaiting_approval")).toBeVisible({
      timeout: 120000,
    });
    await page.screenshot({ path: ".artifacts/run-paused.png" });

    // approve plan, then deploy — each gate creates a fresh pending approval
    await page.goto("/app/approvals");
    for (let i = 0; i < 2; i++) {
      const btn = page.getByRole("button", { name: "Aprovar" }).first();
      await expect(btn).toBeVisible({ timeout: 90000 });
      await btn.click();
      if (i === 0)
        await page.screenshot({ path: ".artifacts/approvals.png" });
      // wait until the click's effect lands (pending approval resolved/created)
      await page.waitForTimeout(4000);
      await page.reload();
    }

    await page.goto("/app/runs");
    await expect
      .poll(
        async () => {
          await page.reload();
          return page.getByText("Concluída").count();
        },
        { timeout: 90000, intervals: [3000] },
      )
      .toBeGreaterThan(0);

    await page.goto("/app/roi");
    await expect(page.getByText("Horas liberadas")).toBeVisible();
    await expect(page.getByText(/^\d[\d.]*,\dh$/)).toBeVisible(); // total card only
    await page.screenshot({ path: ".artifacts/roi.png", fullPage: true });

    await page.goto("/app/monitoring");
    await page.getByLabel(/Verificar os indicadores todo dia/).check();
    await page.getByLabel("Refazer a auditoria completa").selectOption("monthly");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText(/Próxima reauditoria a partir de/)).toBeVisible();
    await page.screenshot({ path: ".artifacts/monitoring.png", fullPage: true });

    await page.goto("/app/graph");
    await expect(page.locator(".react-flow__node").first()).toBeVisible({
      timeout: 20000,
    });
    await page.screenshot({ path: ".artifacts/graph.png" });

    await page.goto("/app");
    await page.screenshot({ path: ".artifacts/overview.png" });
  });

  test("chat answers with R$ value", async ({ page }) => {
    await page.goto("/login");
    await page.fill("#email", EMAIL);
    await page.fill("#password", PASS);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.waitForURL("**/app", { timeout: 20000 });
    await page.goto("/app/chat");
    await page
      .getByRole("button", { name: "O que devo automatizar primeiro?" })
      .click();
    await expect(page.getByText(/R\$/).first()).toBeVisible({
      timeout: 30000,
    });
    await page.screenshot({ path: ".artifacts/chat.png" });
  });

  test("api key works against /api/v1/overview", async ({ page }) => {
    await page.goto("/login");
    await page.fill("#email", EMAIL);
    await page.fill("#password", PASS);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.waitForURL("**/app", { timeout: 20000 });
    await page.goto("/app/settings/api-keys");
    await page.fill("#name", "e2e-key");
    await page.getByRole("button", { name: "Criar" }).click();
    const created = page.locator("code", { hasText: /^fwd_/ });
    await expect(created).toBeVisible();
    const token = await created.textContent();
    await expect(page.getByText("http://localhost:3100/api/mcp").first()).toBeVisible();
    const ctx = await pwRequest.newContext();
    const res = await ctx.get("http://localhost:3100/api/v1/overview", {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.status()).toBe(200);
  });
});
