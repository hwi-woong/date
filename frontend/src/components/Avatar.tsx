import { API_BASE } from "../lib/api";

/** 직접 올린 사진은 "/api/avatars/..." 경로로 저장돼 있어 서버 주소를 붙인다 */
export const avatarSrc = (url: string) => (url.startsWith("/") ? API_BASE + url : url);

export default function Avatar({ user, size = 32 }: { user: { nickname: string; avatarUrl: string | null }; size?: number }) {
  const style = { width: size, height: size, fontSize: size * 0.45 };
  return user.avatarUrl ? (
    <img className="avatar" src={avatarSrc(user.avatarUrl)} alt={user.nickname} style={style} />
  ) : (
    <span className="avatar" style={style}>
      {user.nickname.slice(0, 1)}
    </span>
  );
}
