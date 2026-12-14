import { useState, type CSSProperties, type ReactNode } from "react";
import type { Cover, Icon } from "./types";

/** Botão "+ Novo …" que vira um campo de texto; Enter confirma, Esc cancela. */
export function InlineAdd({ label, onAdd, className = "add" }: { label: string; onAdd: (text: string) => void; className?: string }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const done = (ok: boolean) => {
    if (ok && text.trim()) onAdd(text.trim());
    setText("");
    setOpen(false);
  };
  if (!open)
    return (
      <button className={className} onClick={() => setOpen(true)}>
        + {label}
      </button>
    );
  return (
    <input
      className="inline-input"
      autoFocus
      value={text}
      placeholder={label}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => done(true)}
      onKeyDown={(e) => {
        if (e.key === "Enter") done(true);
        if (e.key === "Escape") done(false);
      }}
    />
  );
}

/** Botão que pede um segundo clique antes de apagar (window.confirm não é confiável em todo webview). */
export function ConfirmButton({ label, onConfirm, className = "ghost danger" }: { label: string; onConfirm: () => void; className?: string }) {
  const [ask, setAsk] = useState(false);
  return ask ? (
    <button className={className} onClick={onConfirm} onBlur={() => setAsk(false)} autoFocus>
      Tem certeza?
    </button>
  ) : (
    <button className={className} onClick={() => setAsk(true)}>
      {label}
    </button>
  );
}

export function Popover({ onClose, children, style }: { onClose: () => void; children: ReactNode; style?: CSSProperties }) {
  return (
    <>
      <div className="pop-backdrop" onClick={onClose} />
      <div className="popover" style={style}>
        {children}
      </div>
    </>
  );
}

export const coverStyle = (c: Cover): CSSProperties =>
  !c ? { background: "var(--col)" } : c.kind === "color" ? { background: `var(--${c.value})` } : { backgroundImage: `url(${c.value})`, backgroundSize: "cover", backgroundPosition: "center" };

export function IconView({ icon, size = 22 }: { icon: Icon; size?: number }) {
  return icon.kind === "emoji" ? (
    <span style={{ fontSize: size, lineHeight: 1 }}>{icon.value}</span>
  ) : (
    <img src={icon.value} alt="" style={{ width: size, height: size, borderRadius: size / 4, objectFit: "cover" }} />
  );
}

/** Lê uma imagem, reduz e devolve data URL (mantém o armazenamento pequeno). */
export async function readImage(file: File, maxPx: number, type: "image/jpeg" | "image/png"): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxPx / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL(type, 0.85);
}
