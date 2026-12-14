// Grafo do "segundo cérebro": monta nós/ligações a partir dos dados e calcula o layout (funções puras).
// Só `import type` aqui, para o teste rodar direto no Node (tests/graph.test.ts).
import type { ColorKey, Page, Subject } from "./types";

export type NodeKind = "subject" | "page" | "tag";
export type GNode = { id: string; kind: NodeKind; label: string; color: ColorKey; ref: string; x: number; y: number; vx: number; vy: number; fixed?: boolean };
export type LinkKind = "subject" | "tag" | "ref";
export type GLink = { source: string; target: string; kind: LinkKind };

export const normTag = (t: string) => t.trim().toLowerCase();

/**
 * Nós: matérias, páginas e tags usadas por 2+ páginas (a tag é a "ponte" entre matérias).
 * Ligações: matéria–página, página–tag e página→página (link `[[…]]` feito no editor).
 */
export function buildGraph(pages: Page[], subjects: Subject[]): { nodes: GNode[]; links: GLink[] } {
  const node = (id: string, kind: NodeKind, label: string, color: ColorKey, ref: string, i: number): GNode => {
    // posição inicial determinística, em espiral, para o layout não depender de sorte
    const a = i * 2.4, r = 40 + 26 * Math.sqrt(i);
    return { id, kind, label, color, ref, x: Math.cos(a) * r, y: Math.sin(a) * r, vx: 0, vy: 0 };
  };
  const nodes: GNode[] = [];
  const links: GLink[] = [];
  const color = (id: string): ColorKey => subjects.find((s) => s.id === id)?.color ?? "lilac";
  subjects.forEach((s) => nodes.push(node(`s:${s.id}`, "subject", s.name, s.color, s.id, nodes.length)));
  const known = new Set(pages.map((p) => p.id));
  const hasSubject = new Set(subjects.map((s) => s.id));
  pages.forEach((p) => {
    nodes.push(node(`p:${p.id}`, "page", p.title || "Sem título", color(p.subjectId), p.id, nodes.length));
    if (hasSubject.has(p.subjectId)) links.push({ source: `s:${p.subjectId}`, target: `p:${p.id}`, kind: "subject" });
  });

  const byTag = new Map<string, Page[]>();
  for (const p of pages) {
    const t = normTag(p.tag);
    if (t) byTag.set(t, [...(byTag.get(t) ?? []), p]);
  }
  for (const [t, group] of byTag) {
    if (group.length < 2) continue;
    nodes.push(node(`t:${t}`, "tag", group[0].tag.trim(), "butter", t, nodes.length));
    group.forEach((p) => links.push({ source: `t:${t}`, target: `p:${p.id}`, kind: "tag" }));
  }

  const seen = new Set<string>();
  for (const p of pages) {
    for (const m of p.content.matchAll(/data-page-ref="([^"]+)"/g)) {
      const key = `${p.id}>${m[1]}`;
      if (m[1] === p.id || !known.has(m[1]) || seen.has(key)) continue;
      seen.add(key);
      links.push({ source: `p:${p.id}`, target: `p:${m[1]}`, kind: "ref" });
    }
  }
  return { nodes, links };
}

export const neighborsOf = (links: GLink[], id: string) => {
  const out = new Set<string>();
  for (const l of links) {
    if (l.source === id) out.add(l.target);
    else if (l.target === id) out.add(l.source);
  }
  return out;
};

const REST: Record<LinkKind, number> = { subject: 120, tag: 130, ref: 170 };

/** Um passo de força: repulsão entre nós, molas nas ligações e leve gravidade ao centro. Devolve a energia (para parar a animação). */
export function tick(nodes: GNode[], links: GLink[], alpha: number): number {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i], b = nodes[j];
      let dx = b.x - a.x, dy = b.y - a.y;
      let d2 = dx * dx + dy * dy;
      if (d2 < 1) (dx = (i % 2 ? 1 : -1), dy = (j % 2 ? 1 : -1), (d2 = 2)); // nós empilhados: empurra para lados diferentes
      const d = Math.sqrt(d2);
      const hub = a.kind === "subject" || b.kind === "subject" ? 3 : 1; // matérias se afastam mais, para separar os grupos
      const f = Math.min((9000 * hub * alpha) / d2, 40);
      a.vx -= (dx / d) * f; a.vy -= (dy / d) * f;
      b.vx += (dx / d) * f; b.vy += (dy / d) * f;
    }
  }
  for (const l of links) {
    const a = byId.get(l.source), b = byId.get(l.target);
    if (!a || !b) continue;
    const dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    const f = (d - REST[l.kind]) * 0.04 * alpha;
    a.vx += (dx / d) * f; a.vy += (dy / d) * f;
    b.vx -= (dx / d) * f; b.vy -= (dy / d) * f;
  }
  let energy = 0;
  for (const n of nodes) {
    if (n.fixed) (n.vx = 0, n.vy = 0);
    else {
      n.vx = (n.vx - n.x * 0.003 * alpha) * 0.78;
      n.vy = (n.vy - n.y * 0.003 * alpha) * 0.78;
      n.x += n.vx; n.y += n.vy;
    }
    energy += n.vx * n.vx + n.vy * n.vy;
  }
  return energy;
}
