import { AttendanceSession, SessionStudent, Student } from "@/types";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

function getSupabase() {
  if (!isSupabaseConfigured()) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env",
    );
  }
  return createClient();
}

function mapStudent(row: Record<string, unknown>): Student {
  return {
    id: row.id as string,
    name: row.name as string,
    email: (row.email as string) ?? "",
    matriculationNumber: row.matriculation_number as string,
    department: (row.department as string) ?? "",
    level: (row.level as string) ?? "",
    faculty: (row.faculty as string) ?? "",
    gender: (row.gender as string) ?? "",
    dateOfBirth: (row.date_of_birth as string) ?? "",
    phoneNumber: (row.phone_number as string) ?? "",
    address: (row.address as string) ?? "",
    profilePicture: (row.profile_picture as string) ?? "",
    faceData: "",
    attendanceScore: (row.attendance_score as number) ?? 0,
    faceReady: (row.face_ready as boolean) ?? false,
  };
}

function mapSession(
  row: Record<string, unknown>,
  students: SessionStudent[] = [],
): AttendanceSession {
  return {
    id: row.id as string,
    courseCode: row.course_code as string,
    courseName: row.course_name as string,
    date: row.date as string,
    timeStart: row.time_start as string,
    timeEnd: row.time_end as string,
    duration: (row.duration as number) ?? 60,
    totalStudents: (row.total_students as number) ?? 0,
    presentStudents: (row.present_students as number) ?? 0,
    absentStudents: (row.absent_students as number) ?? 0,
    students,
    sessionCode: row.session_code as string,
    status: row.status as "active" | "ended",
    latitude: row.latitude as number | null,
    longitude: row.longitude as number | null,
  };
}

function mapAttendanceRecord(row: Record<string, unknown>): SessionStudent {
  return {
    id: row.student_id as string,
    name: row.name as string,
    matricNumber: row.matric_number as string,
    timeJoined: (row.time_joined as string) ?? null,
    status: row.status as "present" | "absent",
  };
}

async function getSessionStudents(sessionId: string): Promise<SessionStudent[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("attendance_records")
    .select("*")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []).map(mapAttendanceRecord);
}

export async function getAllStudents(): Promise<Student[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("students")
    .select("*")
    .order("name");

  if (error) throw new Error(error.message);
  return (data ?? []).map(mapStudent);
}

export async function getStudentById(id: string): Promise<Student | null> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("students")
    .select("*")
    .eq("id", id)
    .single();

  if (error) return null;
  return mapStudent(data);
}

export async function createStudent(
  student: Omit<Student, "id" | "faceData" | "faceReady">,
) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("students")
    .insert({
      name: student.name,
      email: student.email,
      matriculation_number: student.matriculationNumber,
      department: student.department,
      level: student.level,
      faculty: student.faculty,
      gender: student.gender,
      date_of_birth: student.dateOfBirth || null,
      phone_number: student.phoneNumber,
      address: student.address,
      profile_picture: student.profilePicture,
      attendance_score: student.attendanceScore ?? 0,
      face_ready: false,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return mapStudent(data);
}

export async function updateStudent(
  id: string,
  student: Partial<Student>,
) {
  const supabase = getSupabase();
  const payload: Record<string, unknown> = {};
  if (student.name !== undefined) payload.name = student.name;
  if (student.email !== undefined) payload.email = student.email;
  if (student.matriculationNumber !== undefined)
    payload.matriculation_number = student.matriculationNumber;
  if (student.department !== undefined) payload.department = student.department;
  if (student.level !== undefined) payload.level = student.level;
  if (student.faculty !== undefined) payload.faculty = student.faculty;
  if (student.gender !== undefined) payload.gender = student.gender;
  if (student.dateOfBirth !== undefined)
    payload.date_of_birth = student.dateOfBirth || null;
  if (student.phoneNumber !== undefined) payload.phone_number = student.phoneNumber;
  if (student.address !== undefined) payload.address = student.address;
  if (student.profilePicture !== undefined)
    payload.profile_picture = student.profilePicture;
  if (student.attendanceScore !== undefined)
    payload.attendance_score = student.attendanceScore;
  if (student.faceReady !== undefined) payload.face_ready = student.faceReady;

  const { data, error } = await supabase
    .from("students")
    .update(payload)
    .eq("id", id)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return mapStudent(data);
}

export async function deleteStudent(id: string) {
  const supabase = getSupabase();
  const { error } = await supabase.from("students").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function getAllSessions(): Promise<AttendanceSession[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("sessions")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);

  const sessions = await Promise.all(
    (data ?? []).map(async (row) => {
      const students = await getSessionStudents(row.id as string);
      return mapSession(row, students);
    }),
  );

  return sessions;
}

export async function createSession(session: AttendanceSession) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("sessions")
    .insert({
      id: session.id,
      course_code: session.courseCode,
      course_name: session.courseName,
      date: session.date,
      time_start: session.timeStart,
      time_end: session.timeEnd,
      duration: session.duration,
      total_students: session.totalStudents,
      present_students: session.presentStudents,
      absent_students: session.absentStudents,
      session_code: session.sessionCode,
      status: session.status,
      latitude: session.latitude ?? null,
      longitude: session.longitude ?? null,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return mapSession(data, []);
}

export const updateSession = async (
  id: string,
  data: Partial<AttendanceSession>,
) => {
  const supabase = getSupabase();
  const payload: Record<string, unknown> = {};
  if (data.status !== undefined) payload.status = data.status;
  if (data.presentStudents !== undefined)
    payload.present_students = data.presentStudents;
  if (data.absentStudents !== undefined)
    payload.absent_students = data.absentStudents;
  if (data.totalStudents !== undefined)
    payload.total_students = data.totalStudents;

  const { data: updated, error } = await supabase
    .from("sessions")
    .update(payload)
    .eq("id", id)
    .select()
    .single();

  if (error) throw new Error(error.message);
  const students = await getSessionStudents(id);
  return mapSession(updated, students);
};

export const getSessionById = async (
  id: string,
): Promise<AttendanceSession | null> => {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("sessions")
      .select("*")
      .eq("id", id)
      .single();

    if (error || !data) return null;
    const students = await getSessionStudents(id);
    return mapSession(data, students);
  } catch (error) {
    console.error("Error fetching session:", error);
    return null;
  }
};

export const getSessionBySessionCode = async (
  code: string,
): Promise<AttendanceSession | null> => {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("sessions")
      .select("*")
      .eq("session_code", code)
      .maybeSingle();

    if (error || !data) return null;
    const students = await getSessionStudents(data.id as string);
    return mapSession(data, students);
  } catch (error) {
    console.error("Error fetching session by code:", error);
    return null;
  }
};

export const submitAttendance = async (
  sessionId: string,
  student: SessionStudent,
) => {
  const supabase = getSupabase();
  const session = await getSessionById(sessionId);
  if (!session) throw new Error("Session not found");

  const alreadyRegistered = session.students.some(
    (s) => s.id === student.id || s.matricNumber === student.matricNumber,
  );
  if (alreadyRegistered) {
    throw new Error("Attendance already recorded for this student.");
  }

  const { error: insertError } = await supabase.from("attendance_records").insert({
    session_id: sessionId,
    student_id: student.id,
    name: student.name,
    matric_number: student.matricNumber,
    time_joined: student.timeJoined,
    status: student.status,
  });

  if (insertError) {
    if (insertError.code === "23505") {
      throw new Error("Attendance already recorded for this student.");
    }
    throw new Error(insertError.message);
  }

  const presentCount = session.presentStudents + 1;
  const absentCount = Math.max(0, session.totalStudents - presentCount);

  return updateSession(sessionId, {
    presentStudents: presentCount,
    absentStudents: absentCount,
  });
};

export interface StudentFaceImage {
  id: string;
  studentId: string;
  storagePath: string;
  publicUrl: string;
  createdAt: string;
}

export async function getStudentFaceImages(
  studentId: string,
): Promise<StudentFaceImage[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("student_face_images")
    .select("*")
    .eq("student_id", studentId)
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id,
    studentId: row.student_id,
    storagePath: row.storage_path,
    publicUrl: row.public_url,
    createdAt: row.created_at,
  }));
}

export async function getFaceLabelsByMatric(matric: string): Promise<string[]> {
  const supabase = getSupabase();
  const { data: student } = await supabase
    .from("students")
    .select("id")
    .eq("matriculation_number", matric)
    .maybeSingle();

  if (!student) return [];

  const { data: images } = await supabase
    .from("student_face_images")
    .select("public_url")
    .eq("student_id", student.id);

  return (images ?? []).map((img) => img.public_url);
}

export async function uploadStudentFaceImage(
  studentId: string,
  file: File,
): Promise<StudentFaceImage> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(`/api/students/${studentId}/images`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? "Failed to upload image");
  }

  return res.json();
}

export async function deleteStudentFaceImage(
  studentId: string,
  imageId: string,
) {
  const res = await fetch(`/api/students/${studentId}/images/${imageId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? "Failed to delete image");
  }
}

export async function refreshStudentFaceReadiness(studentId: string) {
  const res = await fetch(`/api/students/${studentId}/refresh-face`, {
    method: "POST",
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? "Failed to refresh face data");
  }
  return res.json();
}
