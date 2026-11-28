-- Seed demo students migrated from db/db.json prototype data
-- Run after 001_initial.sql in Supabase SQL editor

INSERT INTO students (name, email, matriculation_number, department, level, faculty, gender, date_of_birth, phone_number, address, attendance_score, face_ready)
VALUES
  ('John Doe', 'john@gmail.com', 'CEE123456', 'Computer Science', '300L', 'Faculty of Computing and Informatics', 'Male', '2003-01-01', '08012345678', '123 University Road, Lagos', 5, false),
  ('Venita Ude', 'jane.smith@gmail.com', 'GOUP23966', 'COMPUTER SCIENCE', 'MSc', 'Faculty of Computing and Informatics', 'Female', '2002-05-15', '08012345679', '456 Tech Lane, Abuja', 10, false),
  ('Christian Chukwu Ronaldo', 'm.brown@yahoo.com', 'CEE100201', 'Mechanical Engineering', '200L', 'Faculty of Engineering', 'Male', '2004-11-20', '09023456789', '789 Mechanic Way, Port Harcourt', 8, false),
  ('Lionel Livinus Messi', 'b.moore@gmail.com', 'CEE123457', 'Cybersecurity', '100L', 'Faculty of Computing and Informatics', 'Male', '2005-10-12', '07088990011', '77 Security Way, Jos', 1, false)
ON CONFLICT (matriculation_number) DO NOTHING;

-- Mark students with local label folders as face-ready (uses public/labels fallback)
UPDATE students SET face_ready = true
WHERE matriculation_number IN ('CEE123456', 'GOUP23966', 'CEE100201', 'CEE123457');
