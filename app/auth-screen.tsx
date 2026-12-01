"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, Heart, KeyRound, LoaderCircle, Mail, PawPrint, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

type Mode = "login" | "signup" | "forgot" | "reset";
type Previous = { name: string; email: string };
export default function AuthScreen({ mode = "login", previous, recoveryAvailable = false, admin = false }: { mode?: Mode; previous?: Previous; recoveryAvailable?: boolean; admin?: boolean }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [done, setDone] = useState(false);
  const [token, setToken] = useState<string | null>(null), [tokenLoaded, setTokenLoaded] = useState(mode !== "reset");
  const capturedToken = useRef(false);
  useEffect(() => {
    if (mode === "reset" && !capturedToken.current) {
      capturedToken.current = true;
      const value = new URLSearchParams(window.location.hash.slice(1)).get("token");
      setToken(value && /^[a-f0-9]{64}$/.test(value) ? value : null); setTokenLoaded(true);
      window.history.replaceState(null, "", window.location.pathname);
    }
    if ("serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, [mode]);
  const title = done ? (mode === "reset" ? "Senha atualizada!" : "Confira seu e-mail") : { login: "Bom ter você aqui.", signup: "Comece por você.", forgot: "Esqueceu a senha?", reset: "Uma nova senha." }[mode];
  const description = done ? (mode === "reset" ? "Agora entre com seu e-mail e a nova senha. Seus pets continuam na sua conta." : "Se este e-mail estiver cadastrado, você receberá um link para criar uma nova senha. Confira também a caixa de spam.") : {
    login: "Entre na sua conta para cuidar de quem faz parte da família.",
    signup: previous ? "Crie a senha do aplicativo e mantenha os pets da sua conta anterior." : "Crie sua conta. Depois, é a vez de cadastrar seu pet.",
    forgot: recoveryAvailable ? "Informe o e-mail da sua conta. Enviaremos um link para você criar outra senha." : "A recuperação por e-mail está indisponível no momento.",
    reset: "Escolha uma senha para voltar ao cantinho dos seus pets.",
  }[mode];
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return; setError("");
    const form = new FormData(event.currentTarget), email = String(form.get("email") || ""), password = String(form.get("password") || ""), confirmation = String(form.get("confirmation") || "");
    if ((mode === "signup" || mode === "reset") && password !== confirmation) { setError("As senhas precisam ser iguais."); return; }
    const body = mode === "signup" ? { name: String(form.get("name") || ""), email, password, confirmation, linkPrevious: !!previous } : mode === "login" ? { email, password, ...(admin ? {adminOnly:true} : {}) } : mode === "forgot" ? { email } : { token, password, confirmation };
    const route = { login: "login", signup: "signup", forgot: "forgot-password", reset: "reset-password" }[mode];
    setBusy(true);
    try {
      const response = await fetch("/api/auth/" + route, { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      let result: { error?: string };
      try { result = await response.json(); } catch { throw new Error("Não foi possível acessar sua conta agora. Tente novamente."); }
      if (!response.ok) throw new Error(result.error || "Não foi possível continuar. Tente novamente.");
      if (mode === "signup" || mode === "login") window.location.assign(mode === "signup" ? "/?novo=1" : admin ? "/administrador" : "/");
      else { setDone(true); setToken(null); }
    } catch (err) { setError(err instanceof Error ? err.message : "Tente novamente."); } finally { setBusy(false); }
  }
  const invalidToken = mode === "reset" && tokenLoaded && !token;
  return <main className="auth-shell">
    <section className="auth-story" aria-label="Meus pets">
      <a href="/" className="auth-brand"><span className="brand-symbol"><PawPrint aria-hidden="true" /></span><span><strong>Meus pets</strong><small>GENTE QUE CUIDA. AMOR QUE FICA.</small></span></a>
      <div className="auth-photo"><img src="/pets/caramel-dog.jpg" alt="Cachorro de pelagem caramelo, em foto ilustrativa" /><div><span><Heart size={18} /> UM CANTINHO SÓ SEU</span><h2>Todo cuidado<br />começa com amor.</h2><p>Os pets, as histórias e os cuidados da sua família, sempre pertinho.</p></div></div>
    </section>
    <section className="auth-panel">
      {mode !== "login" && <a href="/" className="auth-back"><ArrowLeft size={17} /> Voltar para entrar</a>}
      {mode === "signup" && !done && <div className="signup-steps" aria-label="Etapa 1 de 2"><span className="current"><b>1</b> Sua conta</span><i /><span><b>2</b> Seu pet</span></div>}
      {(mode === "forgot" || mode === "reset" || done) && <span className="auth-state-icon">{done ? <Check /> : mode === "forgot" ? <Mail /> : <KeyRound />}</span>}
      <h1>{admin ? "Área do administrador." : title}</h1><p className="auth-description">{admin ? "Entre com a conta autorizada para gerenciar a ONG, os perfis de exemplo e consultar os cadastros." : description}</p>
      {done ? <div className="auth-success" role="status">{mode === "forgot" && <p>O link vale por 30 minutos. Nunca compartilhe esse link nem sua senha.</p>}<Button asChild className="action-button full-width"><a href="/">Voltar para entrar <ArrowRight /></a></Button>{mode === "forgot" && <button className="auth-text-button" onClick={() => { setDone(false); setError(""); }}>Usar outro e-mail ou tentar novamente</button>}</div> : invalidToken ? <div className="form-error" role="alert">Abra o link completo que chegou no seu e-mail. Se ele expirou, solicite outro.<a className="auth-text-button" href="/recuperar-senha">Solicitar novo link</a></div> : <form className="app-form auth-form" onSubmit={submit}>
        {mode === "signup" && <label className="field">Seu nome<input name="name" autoComplete="name" minLength={2} maxLength={100} required defaultValue={previous?.name || ""} placeholder="Nome e sobrenome" /></label>}
        {mode !== "reset" && <label className="field">Seu e-mail<input name="email" type="email" inputMode="email" autoCapitalize="none" autoCorrect="off" autoComplete="email" maxLength={254} required defaultValue={previous?.email || ""} readOnly={!!previous} placeholder="voce@exemplo.com" /></label>}
        {mode !== "forgot" && <PasswordField name="password" label={mode === "login" ? "Sua senha" : "Crie uma senha"} creating={mode !== "login"} />}
        {(mode === "signup" || mode === "reset") && <><p className="auth-password-help" id="password-help">Pelo menos 12 caracteres. Você pode usar uma frase fácil de lembrar.</p><PasswordField name="confirmation" label="Repita a senha" creating /></>}
        {mode === "login" && <a href="/recuperar-senha" className="forgot-link">Esqueci minha senha</a>}
        {mode === "forgot" && !recoveryAvailable && <p className="form-error" role="status">O envio de recuperação ainda não foi configurado. Entre em contato com a administração do aplicativo.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <Button type="submit" className="action-button full-width" disabled={busy || (mode === "reset" && !tokenLoaded) || (mode === "forgot" && !recoveryAvailable)}>{busy ? <LoaderCircle className="spin" /> : <ArrowRight />}{busy ? "Aguarde…" : { login: "Entrar no aplicativo", signup: previous ? "Criar senha e manter meus pets" : "Criar conta e cadastrar meu pet", forgot: "Enviar link por e-mail", reset: "Salvar nova senha" }[mode]}</Button>
      </form>}
      {mode === "login" && !admin && <><p className="auth-switch">Primeira vez por aqui? <a href="/cadastro">Criar minha conta</a></p><a href="/vincular-conta" className="auth-previous">Já cadastrei pets na versão anterior</a></>}
      {mode === "login" && <a href={admin ? "/" : "/administrador"} className="auth-previous">{admin ? "Entrar como dono de pet" : "Entrar como administrador"}</a>}
      {mode === "signup" && <p className="auth-switch">Já tem uma conta? <a href="/">Entrar</a></p>}
      <p className="auth-privacy"><ShieldCheck size={16} /> Seus pets e cuidados ficam na sua conta.</p>
    </section>
  </main>;
}
function PasswordField({ name, label, creating }: { name: string; label: string; creating: boolean }) {
  const [visible, setVisible] = useState(false);
  return <div className="field"><label htmlFor={name}>{label}</label><div className="password-input"><input id={name} name={name} type={visible ? "text" : "password"} autoComplete={creating ? "new-password" : "current-password"} autoCapitalize="none" autoCorrect="off" required minLength={creating ? 12 : 1} maxLength={128} aria-describedby={creating && name === "password" ? "password-help" : undefined} /><button type="button" onClick={() => setVisible(value => !value)} aria-label={(visible ? "Ocultar " : "Mostrar ") + label.toLowerCase()} aria-pressed={visible}>{visible ? <EyeOff size={19} /> : <Eye size={19} />}</button></div></div>;
}
