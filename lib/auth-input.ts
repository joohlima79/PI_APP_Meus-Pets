import { z } from "zod";
export const emailInput = z.string().trim().max(254).email("Informe um e-mail válido.").transform(value => value.toLowerCase());
export const passwordInput = z.string().min(12, "Use uma senha com pelo menos 12 caracteres.").max(128, "Use uma senha com até 128 caracteres.");
export const signupInput = z.object({
  name: z.string().trim().min(2, "Informe seu nome.").max(100), email: emailInput,
  password: passwordInput, confirmation: z.string().max(128), linkPrevious: z.boolean().default(false),
}).strict().refine(value => value.password === value.confirmation, { message: "As senhas precisam ser iguais.", path: ["confirmation"] });
export const resetInput = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/, "O link é inválido. Solicite outro e-mail."), password: passwordInput, confirmation: z.string().max(128) })
  .strict().refine(value => value.password === value.confirmation, { message: "As senhas precisam ser iguais.", path: ["confirmation"] });
