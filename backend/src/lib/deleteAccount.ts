import { prisma } from "./prisma.js";
import { avatarKeyOf, storage } from "./storage.js";
import { thumbnailKey } from "./media.js";

/**
 * 회원 탈퇴: 이 사람의 데이터를 모두 지운다.
 * - 내 게시물(사진·영상 파일 포함), 내 댓글·좋아요, 내가 보낸 DM(파일 포함), 알림 구독, 로그인 토큰, 프로필 사진
 * - 연인이 남아 있으면 커플 공간과 연인의 기록은 그대로 두고, 내가 만든 일정은 연인 이름으로 남긴다
 * - 혼자였으면 커플 공간까지 지운다
 * 파일 삭제는 DB를 지운 뒤 하나씩 시도한다 (실패해도 탈퇴는 완료).
 */
export async function deleteAccount(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: { couple: { include: { users: { select: { id: true } } } } },
  });
  const partnerId = user.couple?.users.find((u) => u.id !== userId)?.id ?? null;
  const dropCouple = !!user.coupleId && !partnerId;

  // 지울 파일 모으기
  const keys: string[] = [];
  const postScope = dropCouple ? { coupleId: user.coupleId! } : { authorId: userId };
  const media = await prisma.media.findMany({ where: { post: postScope }, select: { key: true, hasThumbnail: true } });
  for (const m of media) keys.push(m.key, ...(m.hasThumbnail ? [thumbnailKey(m.key)] : []));
  const msgScope = dropCouple ? { coupleId: user.coupleId! } : { senderId: userId };
  const msgs = await prisma.message.findMany({ where: { ...msgScope, mediaKey: { not: null } }, select: { mediaKey: true } });
  for (const m of msgs) keys.push(m.mediaKey!);
  const avatar = avatarKeyOf(user.avatarUrl);
  if (avatar) keys.push(avatar);

  await prisma.$transaction(async (tx) => {
    await tx.like.deleteMany({ where: { userId } });
    await tx.comment.deleteMany({ where: { authorId: userId } });
    await tx.message.deleteMany({ where: { senderId: userId } });
    await tx.post.deleteMany({ where: { authorId: userId } }); // 사진 정보·남의 댓글·좋아요도 함께 지워짐
    if (dropCouple) {
      await tx.dateEvent.deleteMany({ where: { coupleId: user.coupleId! } });
    } else if (partnerId) {
      await tx.dateEvent.updateMany({ where: { createdById: userId }, data: { createdById: partnerId } });
    }
    await tx.celebrationLog.deleteMany({ where: { key: { contains: userId } } });
    await tx.user.delete({ where: { id: userId } }); // 알림 구독·로그인 토큰은 함께 지워짐
    if (dropCouple) await tx.couple.delete({ where: { id: user.coupleId! } });
  });

  const failed = (await Promise.allSettled(keys.map((k) => storage.remove(k)))).filter((r) => r.status === "rejected").length;
  console.log(`account deleted ${userId}: files ${keys.length - failed}/${keys.length} removed${dropCouple ? ", couple removed" : ""}`);
}
