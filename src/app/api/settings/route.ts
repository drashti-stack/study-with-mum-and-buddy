import { NextResponse } from "next/server";
import { requireMother, requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { assertSameOrigin, handleError } from "@/lib/errors";
import { settingsSchema } from "@/lib/validators";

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
