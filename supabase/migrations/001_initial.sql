-- Smart Attendance production schema

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Students
CREATE TABLE IF NOT EXISTS students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT,
  matriculation_number TEXT UNIQUE NOT NULL,
  department TEXT DEFAULT '',
  level TEXT DEFAULT '',
  faculty TEXT DEFAULT '',
  gender TEXT DEFAULT '',
  date_of_birth DATE,
  phone_number TEXT DEFAULT '',
  address TEXT DEFAULT '',
  profile_picture TEXT DEFAULT '',
  attendance_score INTEGER DEFAULT 0,
  face_ready BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Attendance sessions
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  course_code TEXT NOT NULL,
  course_name TEXT NOT NULL,
  date DATE NOT NULL,
  time_start TEXT NOT NULL,
  time_end TEXT NOT NULL,
  duration INTEGER DEFAULT 60,
  total_students INTEGER DEFAULT 0,
  present_students INTEGER DEFAULT 0,
  absent_students INTEGER DEFAULT 0,
  session_code TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'ended')),
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Attendance records (one per student per session)
CREATE TABLE IF NOT EXISTS attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  matric_number TEXT NOT NULL,
  time_joined TEXT,
  status TEXT NOT NULL DEFAULT 'present' CHECK (status IN ('present', 'absent')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (session_id, student_id)
);

-- Face training images metadata
CREATE TABLE IF NOT EXISTS student_face_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  public_url TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_students_matric ON students(matriculation_number);
CREATE INDEX IF NOT EXISTS idx_sessions_code ON sessions(session_code);
CREATE INDEX IF NOT EXISTS idx_sessions_status ON sessions(status);
CREATE INDEX IF NOT EXISTS idx_attendance_session ON attendance_records(session_id);
CREATE INDEX IF NOT EXISTS idx_face_images_student ON student_face_images(student_id);

-- Updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS students_updated_at ON students;
CREATE TRIGGER students_updated_at
  BEFORE UPDATE ON students
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- RLS
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_face_images ENABLE ROW LEVEL SECURITY;

-- Public read for attendance portal
CREATE POLICY "Public read students" ON students FOR SELECT USING (true);
CREATE POLICY "Public read sessions" ON sessions FOR SELECT USING (true);
CREATE POLICY "Public read face images" ON student_face_images FOR SELECT USING (true);
CREATE POLICY "Public read attendance" ON attendance_records FOR SELECT USING (true);

-- Public insert attendance (students marking presence)
CREATE POLICY "Public insert attendance" ON attendance_records
  FOR INSERT WITH CHECK (true);

-- Authenticated admin full access
CREATE POLICY "Admin manage students" ON students
  FOR ALL USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Admin manage sessions" ON sessions
  FOR ALL USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- Allow attendance portal to update session stats / end sessions
CREATE POLICY "Public update sessions" ON sessions
  FOR UPDATE USING (true)
  WITH CHECK (true);

CREATE POLICY "Admin manage face images" ON student_face_images
  FOR ALL USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Admin manage attendance" ON attendance_records
  FOR ALL USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- Storage bucket (run in Supabase dashboard or via API)
-- Bucket name: face-images (public read)
