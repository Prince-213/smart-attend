import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ matric: string }> },
) {
  const { matric } = await params;
  const supabase = await createClient();

  const { data: student, error: studentError } = await supabase
    .from("students")
    .select("id, matriculation_number, face_ready")
    .eq("matriculation_number", matric)
    .maybeSingle();

  if (studentError) {
    return NextResponse.json({ error: studentError.message }, { status: 500 });
  }

  if (!student) {
    return NextResponse.json({ error: "Student not found" }, { status: 404 });
  }

  const { data: images, error: imagesError } = await supabase
    .from("student_face_images")
    .select("public_url")
    .eq("student_id", student.id);

  if (imagesError) {
    return NextResponse.json({ error: imagesError.message }, { status: 500 });
  }

  const imageUrls = (images ?? []).map((img) => img.public_url);

  // Fallback to local public/labels folder for migrated prototype data
  if (imageUrls.length === 0) {
    const localUrls = await getLocalLabelUrls(matric);
    return NextResponse.json({
      label: student.matriculation_number,
      imageUrls: localUrls,
      faceReady: localUrls.length > 0,
      source: "local",
    });
  }

  return NextResponse.json({
    label: student.matriculation_number,
    imageUrls,
    faceReady: student.face_ready && imageUrls.length > 0,
    source: "supabase",
  });
}

async function getLocalLabelUrls(matric: string): Promise<string[]> {
  try {
    const fs = await import("fs/promises");
    const path = await import("path");
    const labelsDir = path.join(process.cwd(), "public", "labels", matric);
    const files = await fs.readdir(labelsDir);
    const imageFiles = files.filter((f) =>
      /\.(jpe?g|png|webp)$/i.test(f),
    );
    return imageFiles.slice(0, 10).map((f) => `/labels/${matric}/${encodeURIComponent(f)}`);
  } catch {
    return [];
  }
}
