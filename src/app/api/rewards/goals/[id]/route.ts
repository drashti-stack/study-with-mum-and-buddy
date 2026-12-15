import { NextResponse } from "next/server";
import { z } from "zod";
import { requireMother } from "@/server/auth";
import { prisma } from "@/server/db";
import { ApiError, assertSameOrigin, handleError } from "@/server/errors";
import { pushTo } from "@/server/push";
import { childRewards, getChildId, rewardGoals } from "@/server/tasks";
import { CHILD_NAME } from "@/lib/brand";
import { addDays, formatDateOnly, formatLongDate, parseDateOnly, todayISO, weekRange } from "@/lib/dates";

type Context = { params: Promise<{ id: string }> };

/** Offering a dated treat again: the same number of days, starting this week (or right after the old dates). */
function nextDates(start: Date | null, end: Date | null) {
  if (!start || !end) return {};
  const length = Math.round((end.getTime() - start.getTime()) / 86_400_000);
  const afterOld = addDays(formatDateOnly(end), 1);
  const thisWeek = weekRange(todayISO()).start;
  const from = afterOld > thisWeek ? afterOld : thisWeek;
  return { startDate: parseDateOnly(from), endDate: parseDateOnly(addDays(from, length)) };
}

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
      await prisma.reward.create({ data: { title: reward.title, kind: reward.kind, target: reward.target, ...nextDates(reward.startDate, reward.endDate) } });
      return result();
    }
    if (reward.givenAt) throw new ApiError(409, "This treat was already given");
    const childId = await getChildId();
    const goal = (await rewardGoals(await childRewards(childId))).find((item) => item.id === id);
    if (!goal?.unlocked) {
      const left = goal?.remaining ?? 0;
      throw new ApiError(
        400,
        reward.kind === "STARS"
          ? `${CHILD_NAME} needs ${left} more stars first`
          : reward.kind === "STREAK"
            ? `${CHILD_NAME} needs ${left} more days in a row first`
            : left > 0
              ? `${CHILD_NAME} still has ${left} ${left === 1 ? "task" : "tasks"} to finish by ${formatLongDate(goal!.endDate!)}`
              : `This treat is ready on ${formatLongDate(goal!.endDate!)}`,
      );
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
