import { NextResponse } from "next/server";
import { z } from "zod";
import { requireMother } from "@/server/auth";
import { prisma } from "@/server/db";
import { ApiError, assertSameOrigin, handleError } from "@/server/errors";
import { pushTo } from "@/server/push";
import { childRewards, getChildId, rewardGoals } from "@/server/tasks";

type Context = { params: Promise<{ id: string }> };

async function result() {
  const rewards = await childRewards(await getChildId());
  return NextResponse.json({ rewards, goals: await rewardGoals(rewards) });
}

/** "give": Mum hands over the treat (star treats spend the stars). "again": offer the same treat once more. */
export async function PATCH(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    await requireMother();
    const { id } = await context.params;
    const { action } = z.object({ action: z.enum(["give", "again"]) }).parse(await request.json());
    const reward = await prisma.reward.findUnique({ where: { id } });
    if (!reward) throw new ApiError(404, "Treat not found");
    if (action === "again") {
      await prisma.reward.create({ data: { title: reward.title, kind: reward.kind, target: reward.target } });
      return result();
    }
    if (reward.givenAt) throw new ApiError(409, "This treat was already given");
    const childId = await getChildId();
    const current = await childRewards(childId);
    const have = reward.kind === "STARS" ? current.stars : current.streak;
    if (have < reward.target) {
      throw new ApiError(400, reward.kind === "STARS" ? `Kiddo needs ${reward.target - have} more stars first` : `Kiddo needs ${reward.target - have} more days in a row first`);
    }
    await prisma.reward.update({ where: { id }, data: { givenAt: new Date() } });
    await pushTo([childId], { title: "🎁 A treat from Mum!", body: reward.title, url: "/child" });
    return result();
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    await requireMother();
    const { id } = await context.params;
    // Given treats stay as the record of stars spent.
    await prisma.reward.deleteMany({ where: { id, givenAt: null } });
    return result();
  } catch (error) {
    return handleError(error);
  }
}
