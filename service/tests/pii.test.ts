import { describe, it, expect } from "vitest";
import { z } from "zod";
import { redact, restore, isValidCpf, isValidCnpj } from "@/lib/governance/pii";
import { getModel, lastSentPrompt, clearSentPrompts } from "@/lib/agent/model";

const VALID_CPF = "529.982.247-25"; // known-valid check digits
const VALID_CNPJ = "04.252.011/0001-10";

describe("pii redaction", () => {
  it("redacts email, cpf, cnpj, ssn, card, phone", () => {
    const text = [
      "email ana@acme.com.br",
      `cpf ${VALID_CPF}`,
      `cnpj ${VALID_CNPJ}`,
      "ssn 123-45-6789",
      "card 4111 1111 1111 1111",
      "phone (11) 98765-4321",
      "phone2 +55 11 98765-4321",
    ].join(" | ");
    const r = redact(text);
    expect(r.text).toContain("[EMAIL_1]");
    expect(r.text).toContain("[CPF_1]");
    expect(r.text).toContain("[CNPJ_1]");
    expect(r.text).toContain("[SSN_1]");
    expect(r.text).toContain("[CREDIT_CARD_1]");
    expect(r.text).toContain("[PHONE_1]");
    expect(r.text).toContain("[PHONE_2]");
    expect(r.text).not.toContain("ana@acme.com.br");
    expect(r.counts.email).toBe(1);
  });

  it("does not redact invalid cpf/cnpj/luhn", () => {
    const text = "cpf 111.111.111-11 cnpj 11.111.111/1111-11 card 1234 5678 9012 3456";
    const r = redact(text);
    expect(r.text).toContain("111.111.111-11");
    expect(r.text).toContain("11.111.111/1111-11");
    expect(r.text).toContain("1234 5678 9012 3456");
  });

  it("leaves order ids and amounts untouched", () => {
    const text = "Order IDs: A100, A101. Extra line item for $499.";
    const r = redact(text);
    expect(r.text).toBe(text);
  });

  it("placeholder stability and restore round-trip", () => {
    const r = redact("mail a@b.com then again a@b.com and c@d.com");
    expect(r.text).toBe("mail [EMAIL_1] then again [EMAIL_1] and [EMAIL_2]");
    expect(restore(r.text, r.vault)).toBe(
      "mail a@b.com then again a@b.com and c@d.com",
    );
  });

  it("validator sanity", () => {
    expect(isValidCpf(VALID_CPF)).toBe(true);
    expect(isValidCnpj(VALID_CNPJ)).toBe(true);
    expect(isValidCpf("123.456.789-00")).toBe(false);
  });
});

describe("model layer PII", () => {
  it("provider-bound prompt never contains raw email/cpf (mock path)", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.AI_GATEWAY_API_KEY;
    clearSentPrompts();
    const model = getModel();
    const { object } = await model.generateObject({
      task: "reason",
      schema: z.object({ note: z.string() }),
      system: "sys",
      prompt: `Contato do cliente: joao@empresa.com, CPF ${VALID_CPF}`,
      mock: () => ({ note: "ok" }),
    });
    const sent = lastSentPrompt();
    expect(sent).toBeDefined();
    expect(sent!.prompt).not.toContain("joao@empresa.com");
    expect(sent!.prompt).not.toContain(VALID_CPF);
    expect(sent!.prompt).toContain("[EMAIL_1]");
    expect(sent!.prompt).toContain("[CPF_1]");
    expect(object.note).toBe("ok");
  });
});
