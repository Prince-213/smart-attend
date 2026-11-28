"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  Upload,
  Trash2,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  Loader2,
} from "lucide-react";
import {
  getStudentById,
  getStudentFaceImages,
  uploadStudentFaceImage,
  deleteStudentFaceImage,
  refreshStudentFaceReadiness,
  updateStudent,
} from "@/lib/apis";
import { Student, StudentFaceImage } from "@/types";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export default function StudentDetailPage() {
  const params = useParams();
  const studentId = params.id as string;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [student, setStudent] = useState<Student | null>(null);
  const [images, setImages] = useState<StudentFaceImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [studentData, imageData] = await Promise.all([
        getStudentById(studentId),
        getStudentFaceImages(studentId),
      ]);
      setStudent(studentData);
      setImages(imageData);
    } catch (err) {
      toast.error("Failed to load student");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        await uploadStudentFaceImage(studentId, file);
      }
      toast.success("Images uploaded");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDeleteImage = async (imageId: string) => {
    if (!confirm("Remove this face image?")) return;
    try {
      await deleteStudentFaceImage(studentId, imageId);
      toast.success("Image removed");
      loadData();
    } catch (err) {
      toast.error("Failed to delete image");
    }
  };

  const handleRefreshFace = async () => {
    setRefreshing(true);
    try {
      const result = await refreshStudentFaceReadiness(studentId);
      toast.success(
        `Face data refreshed (${result.imageCount} image${result.imageCount !== 1 ? "s" : ""})`,
      );
      loadData();
    } catch (err) {
      toast.error("Failed to refresh face data");
    } finally {
      setRefreshing(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!student) return;
    setSaving(true);
    const form = new FormData(e.currentTarget);
    try {
      const updated = await updateStudent(studentId, {
        name: form.get("name") as string,
        email: form.get("email") as string,
        matriculationNumber: (form.get("matriculationNumber") as string).toUpperCase(),
        department: form.get("department") as string,
        level: form.get("level") as string,
      });
      setStudent(updated);
      toast.success("Profile updated");
    } catch (err) {
      toast.error("Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!student) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Student not found</p>
        <Link
          href="/dashboard/students"
          className={buttonVariants({ className: "mt-4" })}
        >
          Back to students
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Link
        href="/dashboard/students"
        className={buttonVariants({ variant: "ghost" })}
      >
        <ArrowLeft className="h-4 w-4 mr-2" />
        Back to students
      </Link>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{student.name}</h1>
          <p className="font-mono text-gray-500">{student.matriculationNumber}</p>
        </div>
        {student.faceReady ? (
          <Badge className="bg-green-100 text-green-700 border-green-200 w-fit">
            <CheckCircle className="h-3 w-3 mr-1" />
            Recognition ready
          </Badge>
        ) : (
          <Badge variant="outline" className="text-amber-700 border-amber-200 w-fit">
            <AlertCircle className="h-3 w-3 mr-1" />
            Upload face images to enable recognition
          </Badge>
        )}
      </div>

      <form
        onSubmit={handleSaveProfile}
        className="bg-white border rounded-2xl p-6 space-y-4"
      >
        <h2 className="font-semibold text-lg">Profile</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="name">Name</Label>
            <Input id="name" name="name" defaultValue={student.name} />
          </div>
          <div>
            <Label htmlFor="matriculationNumber">Matric Number</Label>
            <Input
              id="matriculationNumber"
              name="matriculationNumber"
              defaultValue={student.matriculationNumber}
              className="font-mono"
            />
          </div>
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" defaultValue={student.email} />
          </div>
          <div>
            <Label htmlFor="department">Department</Label>
            <Input
              id="department"
              name="department"
              defaultValue={student.department}
            />
          </div>
          <div>
            <Label htmlFor="level">Level</Label>
            <Input id="level" name="level" defaultValue={student.level} />
          </div>
        </div>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving..." : "Save Profile"}
        </Button>
      </form>

      <div className="bg-white border rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-lg">Face Images</h2>
            <p className="text-sm text-gray-500">
              Upload clear front-facing photos. The model refreshes automatically after upload.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={handleRefreshFace}
              disabled={refreshing}
            >
              <RefreshCw
                className={`h-4 w-4 mr-2 ${refreshing ? "animate-spin" : ""}`}
              />
              Refresh Model
            </Button>
            <Button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Upload className="h-4 w-4 mr-2" />
              )}
              Upload Images
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="hidden"
              onChange={(e) => handleUpload(e.target.files)}
            />
          </div>
        </div>

        {images.length === 0 ? (
          <div className="border-2 border-dashed rounded-xl p-12 text-center text-gray-400">
            <Upload className="h-10 w-10 mx-auto mb-3 opacity-50" />
            <p>No face images yet. Upload at least one clear photo.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {images.map((img) => (
              <div
                key={img.id}
                className="relative group aspect-square rounded-xl overflow-hidden border bg-gray-50"
              >
                <Image
                  src={img.publicUrl}
                  alt="Face training"
                  fill
                  className="object-cover"
                  unoptimized
                />
                <button
                  type="button"
                  onClick={() => handleDeleteImage(img.id)}
                  className="absolute top-2 right-2 p-1.5 bg-red-600 text-white rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
