"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Loader2 } from "lucide-react";
import { createStudent } from "@/lib/apis";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

const schema = z.object({
  name: z.string().min(2, "Name is required"),
  email: z.string().email("Valid email required").optional().or(z.literal("")),
  matriculationNumber: z.string().min(3, "Matric number is required"),
  department: z.string().optional(),
  level: z.string().optional(),
  faculty: z.string().optional(),
  gender: z.string().optional(),
  phoneNumber: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export default function NewStudentPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      email: "",
      matriculationNumber: "",
      department: "",
      level: "",
      faculty: "",
      gender: "",
      phoneNumber: "",
    },
  });

  const onSubmit = async (data: FormData) => {
    setSubmitting(true);
    try {
      const student = await createStudent({
        name: data.name,
        email: data.email || "",
        matriculationNumber: data.matriculationNumber.toUpperCase(),
        department: data.department || "",
        level: data.level || "",
        faculty: data.faculty || "",
        gender: data.gender || "",
        dateOfBirth: "",
        phoneNumber: data.phoneNumber || "",
        address: "",
        profilePicture: "",
        attendanceScore: 0,
      });
      toast.success("Student created");
      router.push(`/dashboard/students/${student.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create student");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Link
        href="/dashboard/students"
        className={buttonVariants({ variant: "ghost" })}
      >
        <ArrowLeft className="h-4 w-4 mr-2" />
        Back to students
      </Link>

      <div>
        <h1 className="text-2xl font-bold">Add New Student</h1>
        <p className="text-gray-500 text-sm mt-1">
          After creating, upload face images for recognition
        </p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="bg-white border rounded-2xl p-6 space-y-4"
      >
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <Label htmlFor="name">Full Name *</Label>
            <Input id="name" {...register("name")} />
            {errors.name && (
              <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>
            )}
          </div>

          <div>
            <Label htmlFor="matriculationNumber">Matriculation Number *</Label>
            <Input
              id="matriculationNumber"
              {...register("matriculationNumber")}
              className="font-mono uppercase"
            />
            {errors.matriculationNumber && (
              <p className="text-red-500 text-xs mt-1">
                {errors.matriculationNumber.message}
              </p>
            )}
          </div>

          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" {...register("email")} />
          </div>

          <div>
            <Label htmlFor="department">Department</Label>
            <Input id="department" {...register("department")} />
          </div>

          <div>
            <Label htmlFor="level">Level</Label>
            <Input id="level" placeholder="e.g. 300L, MSc" {...register("level")} />
          </div>

          <div>
            <Label htmlFor="faculty">Faculty</Label>
            <Input id="faculty" {...register("faculty")} />
          </div>

          <div>
            <Label htmlFor="gender">Gender</Label>
            <Input id="gender" {...register("gender")} />
          </div>

          <div>
            <Label htmlFor="phoneNumber">Phone</Label>
            <Input id="phoneNumber" {...register("phoneNumber")} />
          </div>
        </div>

        <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Creating...
            </>
          ) : (
            "Create Student"
          )}
        </Button>
      </form>
    </div>
  );
}
