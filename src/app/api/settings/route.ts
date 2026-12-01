import { NextResponse } from "next/server";
import { requireMother, requireUser } from "@/server/auth";
import { prisma } from "@/server/db";
import { assertSameOrigin, handleError } from "@/server/errors";
import { settingsSchema } from "@/server/validators";

async function settings() {
  return prisma.appSetting.upsert({
    where: { id: "app" },
    update: {},
    create: { id: "app", childCanReopenTasks: false },
  });
}

export async function GET() {
  try {
    await requireUser();
    const record = await settings();
    return NextResponse.json({ childCanReopenTasks: record.childCanReopenTasks });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    await requireMother();
    const input = settingsSchema.parse(await request.json());
    const record = await prisma.appSetting.upsert({
      where: { id: "app" },
      update: { childCanReopenTasks: input.childCanReopenTasks },
      create: { id: "app", childCanReopenTasks: input.childCanReopenTasks },
    });
    return NextResponse.json({ childCanReopenTasks: record.childCanReopenTasks });
  } catch (error) {
    return handleError(error);
  }
}
