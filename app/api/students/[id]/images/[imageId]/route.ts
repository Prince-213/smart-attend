import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const BUCKET = "face-images";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; imageId: string }> },
) {
  const { id: studentId, imageId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: image, error: fetchError } = await supabase
    .from("student_face_images")
    .select("*")
    .eq("id", imageId)
    .eq("student_id", studentId)
    .single();

  if (fetchError || !image) {
    return NextResponse.json({ error: "Image not found" }, { status: 404 });
  }

  await supabase.storage.from(BUCKET).remove([image.storage_path]);

  const { error: deleteError } = await supabase
    .from("student_face_images")
    .delete()
    .eq("id", imageId);

  if (deleteError) {
    return NextResponse.json({ error: deleteError.message }, { status: 500 });
  }

  const { count } = await supabase
    .from("student_face_images")
    .select("*", { count: "exact", head: true })
    .eq("student_id", studentId);

  await supabase
    .from("students")
    .update({ face_ready: (count ?? 0) > 0 })
    .eq("id", studentId);

  return NextResponse.json({ success: true });
}
