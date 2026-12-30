/** 카카오맵 JavaScript SDK 불러오기와, 이 앱에서 쓰는 부분만의 타입 */

export type KakaoLatLng = object;
export type KakaoMap = {
  setBounds(b: object, top?: number, right?: number, bottom?: number, left?: number): void;
  getLevel(): number;
  setLevel(level: number): void;
  relayout(): void;
  addControl(control: object, position: unknown): void;
};
export type KakaoMaps = {
  load(cb: () => void): void;
  LatLng: new (lat: number, lng: number) => KakaoLatLng;
  LatLngBounds: new () => { extend(p: KakaoLatLng): void };
  Map: new (el: HTMLElement, opt: { center: KakaoLatLng; level: number }) => KakaoMap;
  CustomOverlay: new (opt: {
    map: KakaoMap; position: KakaoLatLng; content: HTMLElement; xAnchor: number; yAnchor: number; clickable: boolean;
  }) => object;
  ZoomControl: new () => object;
  ControlPosition: { RIGHT: unknown };
  event: { addListener(target: object, type: string, cb: () => void): void };
};

declare global {
  interface Window {
    kakao?: { maps?: KakaoMaps };
  }
}

/** JavaScript 키 (브라우저에 공개되는 키. 카카오에 등록한 도메인에서만 동작) */
const APP_KEY = (import.meta.env.VITE_KAKAO_JS_KEY ?? "").trim();
const TIMEOUT_MS = 8000;

let loading: Promise<KakaoMaps> | null = null;

/** SDK를 한 번만 불러온다. 키가 없거나 도메인 미등록·네트워크 문제면 실패하고, 다음에 다시 시도할 수 있다 */
export function loadKakaoMaps(): Promise<KakaoMaps> {
  if (!APP_KEY) return Promise.reject(new Error("VITE_KAKAO_JS_KEY가 설정되지 않았어요"));
  loading ??= new Promise<KakaoMaps>((resolve, reject) => {
    const script = document.createElement("script");
    const fail = (message: string) => {
      clearTimeout(timer);
      script.remove();
      loading = null;
      reject(new Error(message));
    };
    const timer = setTimeout(() => fail("카카오맵 응답이 없어요"), TIMEOUT_MS);
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(APP_KEY)}&autoload=false`;
    script.async = true;
    script.onerror = () => fail("카카오맵을 불러오지 못했어요 (JavaScript 키와 등록 도메인 확인)");
    script.onload = () => {
      const maps = window.kakao?.maps;
      if (!maps) return fail("카카오맵 SDK가 올바르지 않아요");
      maps.load(() => {
        clearTimeout(timer);
        resolve(maps);
      });
    };
    document.head.appendChild(script);
  });
  return loading;
}
