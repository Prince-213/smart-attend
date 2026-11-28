"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Plus, RefreshCw, UserPlus, CheckCircle, AlertCircle } from "lucide-react";
import { getAllStudents, deleteStudent } from "@/lib/apis";
import { Student } from "@/types";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";

export default function StudentsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);

  const loadStudents = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getAllStudents();
      setStudents(data);
    } catch (err) {
      toast.error("Failed to load students");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete student ${name}? This cannot be undone.`)) return;
    try {
      await deleteStudent(id);
      toast.success("Student deleted");
      loadStudents();
    } catch (err) {
      toast.error("Failed to delete student");
      console.error(err);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Student Management</h1>
          <p className="text-gray-500 text-sm mt-1">
            Add students and upload face images for recognition
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={loadStudents}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Link
            href="/dashboard/students/new"
            className={buttonVariants()}
          >
            <UserPlus className="h-4 w-4 mr-2" />
            Add Student
          </Link>
        </div>
      </div>

      <div className="bg-white border rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-gray-400">Loading students...</div>
        ) : students.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-gray-500 mb-4">No students yet</p>
            <Link
              href="/dashboard/students/new"
              className={buttonVariants()}
            >
              <Plus className="h-4 w-4 mr-2" />
              Add your first student
            </Link>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Matric No.</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Face Ready</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map((student) => (
                <TableRow key={student.id}>
                  <TableCell className="font-medium">{student.name}</TableCell>
                  <TableCell className="font-mono text-sm">
                    {student.matriculationNumber}
                  </TableCell>
                  <TableCell>{student.department}</TableCell>
                  <TableCell>
                    {student.faceReady ? (
                      <Badge className="bg-green-100 text-green-700 border-green-200">
                        <CheckCircle className="h-3 w-3 mr-1" />
                        Ready
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-amber-700 border-amber-200">
                        <AlertCircle className="h-3 w-3 mr-1" />
                        Needs images
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right space-x-2">
                    <Link
                      href={`/dashboard/students/${student.id}`}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      Manage
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-600"
                      onClick={() => handleDelete(student.id, student.name)}
                    >
                      Delete
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
