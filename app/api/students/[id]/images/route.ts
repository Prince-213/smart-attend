import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const BUCKET = "face-images";

async function requireAuth() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { supabase: null, user: null, error: "Unauthorized" as const };
  }

  return { supabase, user, error: null };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("student_face_images")
    .select("*")
    .eq("student_id", id)
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(
    (data ?? []).map((row) => ({
      id: row.id,
      studentId: row.student_id,
      storagePath: row.storage_path,
      publicUrl: row.public_url,
      createdAt: row.created_at,
    })),
  );
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (!auth.supabase) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  const { id: studentId } = await params;
  const formData = await request.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
  const fileName = `${studentId}/${Date.now()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await auth.supabase.storage
    .from(BUCKET)
    .upload(fileName, buffer, {
      contentType: file.type || "image/jpeg",
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 500 });
  }

  const {
    data: { publicUrl },
  } = auth.supabase.storage.from(BUCKET).getPublicUrl(fileName);

  const { data: imageRow, error: dbError } = await auth.supabase
    .from("student_face_images")
    .insert({
      student_id: studentId,
      storage_path: fileName,
      public_url: publicUrl,
    })
    .select()
    .single();

  if (dbError) {
    return NextResponse.json({ error: dbError.message }, { status: 500 });
  }

  await auth.supabase
    .from("students")
    .update({ face_ready: true })
    .eq("id", studentId);

  return NextResponse.json({
    id: imageRow.id,
    studentId: imageRow.student_id,
    storagePath: imageRow.storage_path,
    publicUrl: imageRow.public_url,
    createdAt: imageRow.created_at,
  });
}
