import type React from "react";
/**
 * DM 화면 배경 (이 휴대폰에만 저장 — 연인 화면에는 영향 없음)
 * - 색 테마: 카카오톡처럼 단색 배경
 * - 사진: 휴대폰 사진을 줄여서(긴 변 1280px) 저장
 */
export type DmTheme = { kind: "color"; id: string } | { kind: "photo"; data: string };

export const DM_COLORS: { id: string; name: string; bg: string; dark?: boolean }[] = [
  { id: "white", name: "기본", bg: "#ffffff" },
  { id: "sky", name: "하늘", bg: "#bacee0" },
  { id: "blue", name: "파랑", bg: "#7aa7d9", dark: true },
  { id: "pink", name: "분홍", bg: "#f8d7e3" },
  { id: "peach", name: "주황", bg: "#ffd8b5" },
  { id: "red", name: "빨강", bg: "#e86a6a", dark: true },
  { id: "yellow", name: "노랑", bg: "#fff3b0" },
  { id: "mint", name: "민트", bg: "#c8ecdc" },
  { id: "lavender", name: "보라", bg: "#d9d0f2" },
  { id: "gray", name: "회색", bg: "#e4e6ea" },
  { id: "navy", name: "남색", bg: "#2c3a57", dark: true },
  { id: "black", name: "검정", bg: "#1b1b1d", dark: true },
];

const keyOf = (userId: string) => `hilog.dmTheme.${userId}`;

export function loadDmTheme(userId: string): DmTheme {
  try {
    const v = JSON.parse(localStorage.getItem(keyOf(userId)) ?? "null");
    if (v?.kind === "color" || v?.kind === "photo") return v;
  } catch {}
  return { kind: "color", id: "white" };
}

export function saveDmTheme(userId: string, theme: DmTheme) {
  try {
    localStorage.setItem(keyOf(userId), JSON.stringify(theme));
    return true;
  } catch {
    return false; // 저장 공간 부족
  }
}

/** 배경 스타일과 "어두운 배경인지" (어두우면 날짜 등 글자를 밝게) */
export function dmThemeStyle(theme: DmTheme): { style: React.CSSProperties; dark: boolean; photo: boolean } {
  if (theme.kind === "photo")
    return {
      style: { backgroundImage: `url(${theme.data})`, backgroundSize: "cover", backgroundPosition: "center" },
      dark: true,
      photo: true,
    };
  const c = DM_COLORS.find((x) => x.id === theme.id) ?? DM_COLORS[0];
  return { style: { background: c.bg }, dark: Boolean(c.dark), photo: false };
}

/** 사진을 배경용으로 줄이기 (JPEG, 긴 변 1280px) */
export async function photoToBackground(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("이 사진은 배경으로 쓸 수 없어요"));
      i.src = url;
    });
    const scale = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}
