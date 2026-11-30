import { NextResponse } from "next/server";
import { requireMother } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { assertSameOrigin, handleError } from "@/lib/errors";
import { readNotificationSchema } from "@/lib/validators";

export async function GET() {
  try {
    const user = await requireMother();
    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
      prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    ]);
    return NextResponse.json({
      unreadCount,
      notifications: notifications.map((item) => ({
        id: item.id,
        type: item.type,
        title: item.title,
        body: item.body,
        taskId: item.taskId,
        readAt: item.readAt?.toISOString() ?? null,
        createdAt: item.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireMother();
    const input = readNotificationSchema.parse(await request.json());
    if (input.all) {
      await prisma.notification.updateMany({
        where: { userId: user.id, readAt: null },
        data: { readAt: new Date() },
      });
    } else if (input.id) {
      await prisma.notification.updateMany({
        where: { id: input.id, userId: user.id },
        data: { readAt: new Date() },
      });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}
