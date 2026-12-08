export default function Avatar({ user, size = 32 }: { user: { nickname: string; avatarUrl: string | null }; size?: number }) {
  const style = { width: size, height: size, fontSize: size * 0.45 };
  return user.avatarUrl ? (
    <img className="avatar" src={user.avatarUrl} alt={user.nickname} style={style} />
  ) : (
    <span className="avatar" style={style}>
      {user.nickname.slice(0, 1)}
    </span>
  );
}
