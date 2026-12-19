import { expect, test } from "@playwright/test";

const PAGES: Array<[string, string | RegExp]> = [
  ["/", "Veja onde sua empresa trava"],
  ["/plataforma", /./],
  ["/plugin", /./],
  ["/research", "O Brasil que trabalha, medido em dados públicos"],
  ["/research/state-of-work-contabilidade-2026", /State of Work/],
  ["/academy", "Aprenda a trabalhar como um FDE"],
  ["/academy/o-que-e-um-fde", "O que é um FDE"],
  ["/seguranca", /./],
  ["/precos", /./],
  ["/docs", "Documentação"],
  ["/demo", /Auditoria de exemplo/],
  ["/agendar", "Agende o diagnóstico de um processo"],
];

test.describe.configure({ mode: "parallel" });

for (const [path, heading] of PAGES) {
  test(`${path} opens at the top, fits a phone and has working links`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const name = path === "/" ? "home" : path.slice(1).replaceAll("/", "-");
    await page.setViewportSize({ width: 1440, height: 900 });
    expect((await page.goto(path))?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await page.screenshot({ path: `.artifacts/site/${name}-desktop.png`, fullPage: true });

    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, "scrolls sideways on a phone").toBe(0);
    await page.screenshot({ path: `.artifacts/site/${name}-mobile.png`, fullPage: true });

    // Links in the page itself; nav and footer point at PAGES, /login and /demo.
    const hrefs = await page.locator("main a[href^='/']").evaluateAll((as) => [
      ...new Set(as.map((a) => a.getAttribute("href")!.split("#")[0])),
    ]);
    for (const href of hrefs) expect((await page.request.get(href)).status(), href).toBe(200);
    expect(errors).toEqual([]);
  });
}

test("nav and footer only point at pages that exist", async ({ page }) => {
  await page.goto("/");
  const hrefs = await page.locator("header a[href^='/'], footer a[href^='/']").evaluateAll((as) => [
    ...new Set(as.map((a) => a.getAttribute("href")!)),
  ]);
  const known = new Set([...PAGES.map(([p]) => p), "/login"]);
  expect(hrefs.filter((h) => !known.has(h))).toEqual([]);
});

test("the report shows ranges up front and the method one click away", async ({ page }) => {
  await page.goto("/research/state-of-work-contabilidade-2026");
  await expect(page.getByText("por ano, na empresa típica").first()).toBeVisible();
  await expect(page.getByText(/^R\$.+ a R\$.+ por ano$/).first()).toBeVisible();
  await expect(page.getByText("É um indício, não uma conclusão.")).toBeVisible();
  await expect(page.getByText("Provisório: saltou em 2025, com amostra menor")).toHaveCount(2);
  await expect(page.getByText(/Elas não são empresas médias de capital fechado/)).toBeVisible();
  await page.getByText(/O método e as \d+ premissas/).first().click();
  await expect(page.getByRole("columnheader", { name: "Premissa" }).first()).toBeVisible();
  await page.getByLabel("Seu setor").selectOption("Educação");
  await expect(page.getByText("sem amostra").first()).toBeVisible();
});

test("the living operation calms down with Forward and can be paused", async ({ page }) => {
  await page.goto("/");
  const ring = page.locator("header", { has: page.getByRole("heading", { level: 1 }) });
  await ring.getByRole("button", { name: "Com o Forward" }).click();
  await expect(ring.getByRole("button", { name: "Com o Forward" })).toHaveAttribute("aria-pressed", "true");
  await expect(ring.getByRole("button", { name: "Hoje" })).toHaveAttribute("aria-pressed", "false");
  await ring.getByRole("button", { name: /Pausar/ }).click();
  await expect(ring.getByRole("button", { name: /Continuar|Retomar/ })).toBeVisible();
});

test("the approval demo waits for a person and masks personal data first", async ({ page }) => {
  await page.goto("/");
  const demo = page.locator("section", { has: page.getByRole("heading", { name: "O agente propõe. Você decide." }) });
  const approve = demo.getByRole("button", { name: "Aprovar" });
  await expect(approve).toBeDisabled();
  await demo.scrollIntoViewIfNeeded();
  await expect(approve).toBeEnabled({ timeout: 15_000 });
  await expect(demo.getByText("11.222.333/0001-81")).toHaveCount(0);
  await expect(demo.getByText("Lançado no ERP")).toHaveCount(0);
  await demo.getByRole("button", { name: "Recusar" }).click();
  await expect(demo.getByText("Você recusou. Nada foi escrito")).toBeVisible();
  await demo.getByRole("button", { name: "Ver de novo" }).click();
  await expect(approve).toBeEnabled({ timeout: 15_000 });
  await approve.click();
  await expect(demo.getByText("Você aprovou. Lançado no ERP")).toBeVisible();
});

test("the security page masks what the visitor types", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (r) => r.method() !== "GET" && sent.push(r.url()));
  await page.goto("/seguranca");
  await page.getByLabel("O que você escreve").fill("CPF 529.982.247-25, fale com joao@exemplo.com");
  const masked = page.getByTestId("masked");
  await expect(masked).toContainText("CPF_1");
  await expect(masked).toContainText("EMAIL_1");
  await expect(masked).not.toContainText("529.982");
  expect(sent.filter((u) => !u.includes("__next"))).toEqual([]);
});

test("the calculator and the monitor answer to the keyboard", async ({ page }) => {
  await page.goto("/plataforma");
  const cost = page.locator("section", { has: page.getByRole("heading", { name: "Quanto custa um processo seu?" }) });
  await expect(cost.getByText("R$ 70 mil")).toBeVisible();
  await page.getByLabel("Itens por mês").focus();
  await page.keyboard.press("End");
  await expect(cost.getByText("R$ 70 mil")).toHaveCount(0);
  await page.getByRole("button", { name: "Provocar uma queda" }).press("Enter");
  await expect(page.getByText("Alerta enviado: o acerto caiu")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Aprovar pagamento" }).click();
  await expect(page.getByRole("button", { name: "Aprovar pagamento" })).toHaveAttribute("aria-pressed", "true");
});

// Regression: a fast scroll can deliver "left" and "entered" in one batch. Reading
// only the first entry left the diagram frozen while on screen.
test("diagrams start even when the visibility notices arrive together", async ({ page }) => {
  await page.addInitScript(() => {
    const Native = window.IntersectionObserver;
    window.IntersectionObserver = class extends Native {
      constructor(cb: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        super((entries, io) => {
          const e = entries[entries.length - 1];
          const stale = { isIntersecting: !e.isIntersecting, target: e.target } as IntersectionObserverEntry;
          cb([stale, ...entries], io);
        }, options);
      }
    };
  });
  await page.goto("/plugin");
  await expect(page.getByText("/forward:audit ./contas-a-pagar", { exact: false }).first()).toBeVisible();
  await page.goto("/plataforma");
  await page.getByRole("button", { name: "Provocar uma queda" }).click();
  await expect(page.getByText("Alerta enviado: o acerto caiu")).toBeVisible({ timeout: 15_000 });
});

test("with reduced motion the diagrams are complete and still", async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  await page.goto("/plugin");
  await expect(page.getByText("Relatório pronto: state-of-work.md")).toBeVisible();
  await page.goto("/");
  expect(
    await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length),
  ).toBe(0);
  await page.close();
});

test("a visitor can ask for a diagnosis", async ({ page }) => {
  await page.goto("/agendar");
  await page.getByLabel("Nome").fill("Visitante E2E");
  await page.getByLabel("E-mail de trabalho").fill(`lead-${Date.now()}@test.dev`);
  await page.getByLabel("Empresa").fill("Empresa E2E");
  await page.getByRole("button", { name: "Agendar diagnóstico" }).click();
  await expect(page.getByRole("heading", { name: "Pedido recebido" })).toBeVisible();
});

test("no other site can frame the app", async ({ request }) => {
  for (const path of ["/", "/login", "/api/v1/overview"]) {
    const headers = (await request.get(path)).headers();
    expect(headers["content-security-policy"], path).toContain("frame-ancestors 'none'");
    expect(headers["strict-transport-security"], path).toContain("max-age=");
  }
});
