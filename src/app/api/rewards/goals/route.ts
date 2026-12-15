import { NextResponse } from "next/server";
import { requireMother, requireUser } from "@/server/auth";
import { prisma } from "@/server/db";
import { assertSameOrigin, handleError } from "@/server/errors";
import { childRewards, getChildId, rewardGoals } from "@/server/tasks";
import { rewardSchema } from "@/server/validators";
import { parseDateOnly } from "@/lib/dates";

export async function GET() {
  try {
    await requireUser();
    const rewards = await childRewards(await getChildId());
    return NextResponse.json({ rewards, goals: await rewardGoals(rewards) });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireMother();
    const input = rewardSchema.parse(await request.json());
    await prisma.reward.create({
      data:
        input.kind === "WEEK"
          ? { title: input.title, kind: "WEEK", target: 0, startDate: parseDateOnly(input.startDate), endDate: parseDateOnly(input.endDate) }
          : input,
    });
    const rewards = await childRewards(await getChildId());
    return NextResponse.json({ rewards, goals: await rewardGoals(rewards) }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
