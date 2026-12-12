import { framing } from "./framing";
import { siteConfig } from "#/site.config";
import type { Formation } from "./formation";
import { shapes } from "./labels";

export const textLimit = 18;

export function skyHash(form: Formation, night: boolean) {
  const params = new URLSearchParams({ sky: night ? "night" : "sunset" });
  if (form.kind === "text") params.set("text", form.text);
  if (form.kind === "shape") params.set("shape", form.shape);
  return "#" + params.toString();
}

export function readSky(hash: string): { form: Formation; night: boolean } | null {
  if (!hash.startsWith("#sky=") || hash.length > 512) return null;
  const params = new URLSearchParams(hash.slice(1));
  const night = params.get("sky") === "night";
  const text = params.get("text")?.trim();
  const shape = shapes.find((key) => key === params.get("shape"));
  if (shape) return { form: { kind: "shape", shape }, night };
  if (text && text.length <= textLimit) return { form: { kind: "text", text }, night };
  return { form: { kind: "name" }, night };
}

export async function postcard(scene: HTMLImageElement, canvas: HTMLCanvasElement) {
  const card = document.createElement("canvas");
  card.width = canvas.width;
  card.height = canvas.height;
  const ctx = card.getContext("2d")!;
  const { x, y, w, h } = framing(card.width, card.height);
  ctx.drawImage(scene, x, y, w, h);
  ctx.drawImage(canvas, 0, 0);
  const s = Math.min(card.width, card.height);
  ctx.font = `600 ${s * 0.023}px "Sky Sans", sans-serif`;
  ctx.fillStyle = "#fffef1";
  ctx.textAlign = "right";
  ctx.shadowColor = "#152638";
  ctx.shadowBlur = s * 0.005;
  ctx.fillText(siteConfig.name, card.width - s * 0.04, card.height - s * 0.04);
  const blob = await new Promise<Blob | null>((resolve) => card.toBlob(resolve, "image/png"));
  return blob && new File([blob], "saad-sh.png", { type: blob.type });
}
