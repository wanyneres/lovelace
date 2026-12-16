import { useState } from "react";
import { changePassword, changeUsername, signOut, useAccount } from "../account";
import { streak } from "../insights";
import { setInternship, setProfile, useStore } from "../store";
import { INTERN_SUBJECT, isKnowledge, type Internship, type Profile } from "../types";
import { readImage } from "../ui";

type Key = Exclude<keyof Profile, "interning" | "photo">;

export default function Perfil() {
  const a = useAccount();
  const [p, setP] = useState(useStore((s) => s.profile));
  const [job, setJob] = useState(useStore((s) => s.internship));
  const logs = useStore((s) => s.logs);
  const pages = useStore((s) => s.pages);
  const subjects = useStore((s) => s.subjects);
  const [user, setUser] = useState<string | null>(null); // null = não mexeu
  const [msg, setMsg] = useState("");
  const [pw, setPw] = useState<{ old: string; next: string } | null>(null);
  const [pwMsg, setPwMsg] = useState("");

  const field = (k: Key, label: string, placeholder = "", type = "text", full = false) => (
    <label className={full ? "full" : ""}>
      {label}
      <input type={type} value={p[k]} placeholder={placeholder} onChange={(e) => (setP({ ...p, [k]: e.target.value }), setMsg(""))} />
    </label>
  );
  const jobField = (k: keyof Internship, label: string, type = "text") => (
    <label>
      {label}
      <input type={type} value={job[k]} onChange={(e) => (setJob({ ...job, [k]: e.target.value }), setMsg(""))} />
    </label>
  );

  async function photo(f?: File) {
    if (!f) return;
    try {
      const url = await readImage(f, 320, "image/jpeg");
      setP((x) => ({ ...x, photo: url }));
      setMsg("");
    } catch {
      alert("Não consegui ler essa imagem.");
    }
  }

  async function save() {
    setProfile(p);
    setInternship(job);
    if (user !== null && user !== (a.username ?? "")) {
      const err = await changeUsername(user);
      if (err) return setMsg(`Salvei o perfil, mas não o nome de usuário: ${err}`);
    }
    setUser(null);
    setMsg("Perfil salvo ✓");
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!pw) return;
    const err = await changePassword(pw.old, pw.next);
    setPwMsg(err ?? "Senha alterada ✓");
    if (!err) setPw(null);
  }

  const minutes = logs.reduce((t, l) => t + l.minutes, 0);
  const stats = [
    [`${Math.floor(minutes / 60)}h`, "estudadas"],
    [`🔥 ${streak(logs, new Date())}`, "dias seguidos"],
    [pages.filter((x) => x.subjectId !== INTERN_SUBJECT).length, "páginas escritas"],
    [subjects.filter((s) => !isKnowledge(s)).length, "matérias"],
  ];

  return (
    <div className="stack perfil">
      <h1>Meu perfil</h1>

      <section className="pf-card pf-hero">
        <div className="pf-cover" />
        <div className="pf-me">
          <label className="pf-avatar" title="Trocar foto" style={p.photo ? { backgroundImage: `url(${p.photo})` } : undefined}>
            {!p.photo && <span>🐰</span>}
            <b>📷</b>
            <input type="file" accept="image/*" hidden aria-label="Trocar foto" onChange={(e) => (void photo(e.target.files?.[0]), (e.target.value = ""))} />
          </label>
          <div className="pf-who">
            <strong>{p.name || "Seu nome"}</strong>
            {a.username && <span>@{a.username}</span>}
            <div className="pf-tags">
              {p.course && <span className="tag c-lilac">🎓 {p.course}</span>}
              {p.interning && <span className="tag c-mint">💼 Estagiando</span>}
            </div>
            {p.photo && <button className="ghost" onClick={() => setP({ ...p, photo: "" })}>Remover foto</button>}
          </div>
        </div>
      </section>

      <section className="pf-card">
        <h3>📊 Meu progresso</h3>
        <div className="pf-stats">
          {stats.map(([n, l]) => (
            <div key={l}><b>{n}</b><span>{l}</span></div>
          ))}
        </div>
      </section>

      <section className="pf-card">
        <h3>👤 Dados pessoais</h3>
        <div className="pf-grid">
          {field("name", "Nome", "Seu nome")}
          {field("nickname", "Como quer ser chamada/o", "Aparece no “Boa tarde!”")}
          {field("birthday", "Data de nascimento", "", "date")}
          {field("city", "Cidade", "Brasília, DF")}
          {field("pronouns", "Pronomes (opcional)", "ela/dela, ele/dele, elu/delu…")}
          <label className="full">
            Bio
            <textarea value={p.bio} placeholder="Uma frase sobre você" onChange={(e) => (setP({ ...p, bio: e.target.value }), setMsg(""))} />
          </label>
        </div>
      </section>

      <section className="pf-card">
        <h3>🎓 Vida acadêmica</h3>
        <div className="pf-grid">
          {field("university", "Faculdade", "Nome da universidade")}
          {field("course", "Curso", "Engenharia de Software")}
          {field("term", "Semestre atual", "4", "number")}
          {field("graduation", "Previsão de formatura", "", "month")}
          {field("interests", "Áreas de interesse", "IA, dados, front-end…", "text", true)}
        </div>
      </section>

      <section className="pf-card">
        <label className="pf-switch">
          <h3>💼 Estou estagiando</h3>
          <input type="checkbox" role="switch" checked={p.interning} onChange={(e) => (setP({ ...p, interning: e.target.checked }), setMsg(""))} />
        </label>
        {p.interning && (
          <>
            <div className="pf-grid">
              {jobField("company", "Empresa")}
              {jobField("role", "Cargo")}
              {jobField("start", "Início", "date")}
              {jobField("end", "Término previsto", "date")}
            </div>
            <p className="sub">São os mesmos dados da aba Estágio: mudou aqui, muda lá.</p>
          </>
        )}
      </section>

      <section className="pf-card">
        <h3>🔗 Links</h3>
        <div className="pf-grid">
          {field("github", "GitHub", "github.com/voce")}
          {field("linkedin", "LinkedIn", "linkedin.com/in/voce")}
          {field("site", "Portfólio ou site", "https://", "text", true)}
        </div>
      </section>

      {a.phase === "signed" && (
        <section className="pf-card">
          <h3>🔒 Conta e segurança</h3>
          <div className="pf-grid">
            <label className="full">
              Nome de usuário
              <input value={user ?? a.username ?? ""} autoCapitalize="none" spellCheck={false} onChange={(e) => (setUser(e.target.value), setMsg(""))} />
            </label>
            <label className="full">
              E-mail conectado
              <input value={a.email ?? ""} readOnly />
            </label>
          </div>
          {pw ? (
            <form className="pf-grid" onSubmit={savePassword}>
              <label>
                Senha atual
                <input type="password" autoComplete="current-password" required value={pw.old} onChange={(e) => setPw({ ...pw, old: e.target.value })} />
              </label>
              <label>
                Nova senha
                <input type="password" autoComplete="new-password" required value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
              </label>
              <div className="pf-actions full">
                <button className="btn" type="submit" disabled={a.busy}>Salvar senha</button>
                <button className="ghost" type="button" onClick={() => (setPw(null), setPwMsg(""))}>Cancelar</button>
              </div>
            </form>
          ) : (
            <div className="pf-pw">
              <span>Senha <b>••••••••••</b></span>
              <button className="ghost" onClick={() => (setPw({ old: "", next: "" }), setPwMsg(""))}>Alterar senha</button>
            </div>
          )}
          {pwMsg && <p className="sub" role="status">{pwMsg}</p>}
        </section>
      )}

      <div className="pf-end">
        {a.phase === "signed" ? <button className="ghost" disabled={a.busy} onClick={async () => setMsg((await signOut()) ?? "")}>Sair da conta</button> : <span />}
        <button className="btn" disabled={a.busy} onClick={() => void save()}>Salvar alterações</button>
      </div>
      {msg && <p className="sub" role="status">{msg}</p>}
    </div>
  );
}
