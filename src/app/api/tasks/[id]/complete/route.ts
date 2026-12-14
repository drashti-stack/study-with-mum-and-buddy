import { NextResponse } from "next/server";
import { ApiError } from "@/server/errors";
import { requireChild } from "@/server/auth";
import { assertSameOrigin, handleError } from "@/server/errors";
import { setCompletion } from "@/server/tasks";
import { completeSchema } from "@/server/validators";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    const child = await requireChild();
    const { id } = await context.params;
    // "Done" arrives as a form with the photo of the finished work; the other actions are JSON.
    const isForm = request.headers.get("content-type")?.includes("multipart/form-data") ?? false;
    let action: unknown;
    let photo: File | null = null;
    if (isForm) {
      const form = await request.formData();
      action = form.get("action");
      const file = form.get("photo");
      if (file instanceof File && file.size > 0) photo = file;
    } else {
      action = ((await request.json()) as { action?: unknown }).action;
    }
    const input = completeSchema.parse({ action });
    if (input.action === "complete" && !photo) throw new ApiError(400, "Take a photo of your finished work first");
    const task = await setCompletion(id, child.id, input.action, photo);
    return NextResponse.json({ task });
  } catch (error) {
    return handleError(error);
  }
}
