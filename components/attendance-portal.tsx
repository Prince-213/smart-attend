"use client";

// pages/AttendancePortal.tsx - Complete attendance portal with face verification
import React, { useState, useEffect, useRef, useCallback } from "react";

import {
  Camera,
  CheckCircle,
  XCircle,
  User,
  BookOpen,
  Calendar,
  Clock,
  Hash,
  ChevronDown,
  AlertCircle,
  Fingerprint,
  Smile,
  Loader2,
  ArrowLeft,
  Shield,
  Users,
  MapPin,
  Download,
  LogOut,
  TriangleAlert,
  User2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { AttendanceSession, SessionStudent, Student } from "@/types";
import {
  getSessionById,
  submitAttendance,
  getAllStudents,
  updateSession,
} from "@/lib/apis";
import haversine from "haversine-distance";
import { toast } from "sonner";
import * as faceapi from "face-api.js";
import {
  loadFaceModels,
  buildFaceMatcher,
  isValidMatch,
  MATCH_THRESHOLD,
} from "@/lib/face-recognition";
import { Button } from "./ui/button";

const AttendancePortal = ({ sessionCode }: { sessionCode: string }) => {
  const navigate = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const faceMatcherRef = useRef<faceapi.FaceMatcher | null>(null);
  const submittedRef = useRef(false);
  const [modelsReady, setModelsReady] = useState(false);
  const [faceSetupError, setFaceSetupError] = useState<string | null>(null);
  const [detectionInfo, setDetectionInfo] = useState({
    label: "",
    distance: 1,
    matched: false,
  });

  const [step, setStep] = useState<
    "select" | "verify" | "biometric" | "success"
  >("select");
  const [session, setSession] = useState<AttendanceSession | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [verificationError, setVerificationError] = useState<string | null>(
    null,
  );

  const [selectedStudent, setSelectedStudent] = useState("");
  const [regNo, setRegNo] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<
    "idle" | "success" | "failed"
  >("idle");
  const [timer, setTimer] = useState<number | null>(null);
  const [distanceToVenue, setDistanceToVenue] = useState<number | null>(null);

  const processAttendanceSubmission = useCallback(
    async (success: boolean) => {
      if (!success || !session) return;

      setIsSubmitting(true);
      try {
        const studentInfo = students.find((s) => s.id === selectedStudent);
        if (!studentInfo) throw new Error("Student data missing");

        const now = new Date();
        const timeJoined = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;

        const attendanceRecord: SessionStudent = {
          id: studentInfo.id,
          name: studentInfo.name,
          matricNumber: studentInfo.matriculationNumber,
          timeJoined,
          status: "present",
        };

        await submitAttendance(session.id, attendanceRecord);
        setVerificationStatus("success");
        setStep("success");
      } catch (error) {
        console.error("Failed to submit attendance:", error);
        submittedRef.current = false;
        const message =
          error instanceof Error ? error.message : "Submission failed";
        toast.error(message);
        setVerificationStatus("failed");
        setVerificationError(message);
      } finally {
        setIsSubmitting(false);
        setIsVerifying(false);
      }
    },
    [session, students, selectedStudent],
  );

  // Load face-api models on mount
  useEffect(() => {
    loadFaceModels()
      .then(() => setModelsReady(true))
      .catch((err) => {
        console.error("Model load failed:", err);
        toast.error("Face recognition models failed to load");
      });
  }, []);

  // Mobile-friendly camera setup
  useEffect(() => {
    let stream: MediaStream | null = null;
    let isActive = true;

    if (step === "biometric") {
      submittedRef.current = false;
      setFaceSetupError(null);

      const constraints: MediaStreamConstraints = {
        audio: false,
        video: {
          facingMode: { ideal: "user" },
          width: { ideal: 1280, max: 1920 },
          height: { ideal: 720, max: 1080 },
        },
      };

      navigator.mediaDevices
        .getUserMedia(constraints)
        .then((s) => {
          if (!isActive) {
            s.getTracks().forEach((track) => track.stop());
            return;
          }
          stream = s;
          const video = videoRef.current;
          if (video) {
            video.srcObject = stream;
            video.muted = true;
            video.playsInline = true;
            video.setAttribute("playsinline", "true");
            void video.play().catch(console.error);
          }
        })
        .catch((err) => {
          console.error("Camera access error:", err);
          toast.error("Camera access required", {
            description: "Please allow front camera access to verify your face.",
          });
        });
    }

    return () => {
      isActive = false;
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [step]);

  // Build face matcher when entering biometric step
  useEffect(() => {
    if (step !== "biometric" || !modelsReady || !selectedStudent) return;

    const student = students.find((s) => s.id === selectedStudent);
    if (!student) return;

    let cancelled = false;

    async function setupMatcher() {
      try {
        const res = await fetch(
          `/api/face-labels/${encodeURIComponent(student!.matriculationNumber)}`,
        );
        if (!res.ok) throw new Error("Failed to load face data");
        const data = await res.json();

        if (!data.imageUrls?.length) {
          setFaceSetupError(
            "No face images registered for this student. Contact admin.",
          );
          return;
        }

        const matcher = await buildFaceMatcher([
          { label: student!.matriculationNumber, imageUrls: data.imageUrls },
        ]);

        if (cancelled) return;

        if (!matcher) {
          setFaceSetupError(
            "Could not process face images. Ask admin to upload clearer photos.",
          );
          return;
        }

        faceMatcherRef.current = matcher;
        setFaceSetupError(null);
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setFaceSetupError("Failed to prepare face verification.");
        }
      }
    }

    setupMatcher();

    return () => {
      cancelled = true;
      faceMatcherRef.current = null;
    };
  }, [step, modelsReady, selectedStudent, students]);

  // Sync canvas size to container for mobile
  useEffect(() => {
    if (step !== "biometric") return;
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const resize = () => {
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [step]);

  // Face detection loop
  useEffect(() => {
    let intervalId: NodeJS.Timeout | undefined;
    let running = true;

    async function detectLoop() {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const container = containerRef.current;
      const matcher = faceMatcherRef.current;

      if (!video || !canvas || !container || !matcher || video.readyState < 2) {
        return;
      }

      const displaySize = {
        width: container.clientWidth,
        height: container.clientHeight,
      };

      faceapi.matchDimensions(canvas, displaySize);

      const detections = await faceapi
        .detectAllFaces(video, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.5 }))
        .withFaceLandmarks()
        .withFaceDescriptors();

      if (!running) return;

      const resizedDetections = faceapi.resizeResults(detections, displaySize);
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);

      const student = students.find((s) => s.id === selectedStudent);
      const targetLabel = student?.matriculationNumber ?? "";

      if (resizedDetections.length === 0) {
        setDetectionInfo({ label: "", distance: 1, matched: false });
        return;
      }

      const results = resizedDetections.map((d) =>
        matcher.findBestMatch(d.descriptor),
      );

      results.forEach((result, i) => {
        const box = resizedDetections[i].detection.box;
        const matched = isValidMatch(result, targetLabel);
        const drawBox = new faceapi.draw.DrawBox(box, {
          label: `${result.label} (${result.distance.toFixed(2)})`,
          boxColor: matched ? "#22c55e" : "#ef4444",
        });
        drawBox.draw(canvas);
      });

      const best = results[0];
      const matched = isValidMatch(best, targetLabel);

      setDetectionInfo({
        label: best.label,
        distance: best.distance,
        matched,
      });

      if (
        matched &&
        !submittedRef.current &&
        !isSubmitting &&
        step === "biometric"
      ) {
        submittedRef.current = true;
        setIsVerifying(true);
        void processAttendanceSubmission(true);
      }
    }

    if (step === "biometric" && modelsReady && !faceSetupError) {
      intervalId = setInterval(() => {
        void detectLoop();
      }, 200);
    }

    return () => {
      running = false;
      clearInterval(intervalId);
    };
  }, [
    step,
    modelsReady,
    faceSetupError,
    selectedStudent,
    students,
    isSubmitting,
    processAttendanceSubmission,
  ]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [sessionData, studentsData] = await Promise.all([
          getSessionById(sessionCode),
          getAllStudents(),
        ]);

        if (!sessionData) {
          setError("Session not found.");
          return;
        }
        if (sessionData.status === "ended") {
          setError("This session has ended.");
          return;
        }
        setSession(sessionData);
        setStudents(studentsData);

        // Check proximity if session has location
        if (sessionData.latitude && sessionData.longitude) {
          navigator.geolocation.getCurrentPosition(
            (position) => {
              const start = {
                latitude: sessionData.latitude as number,
                longitude: sessionData.longitude as number,
              };
              const end = {
                latitude: position.coords.latitude,
                longitude: position.coords.longitude,
              };
              const distance = haversine(start, end);

              console.log("the distance is" + distance);

              if (distance > 3000) {
                toast.error("You are far from the lecture hall", {
                  description:
                    "Please go to the lecture hall to register attendance",
                  duration: 5000,
                });
                setVerificationError(
                  "Proximity check failed: You are far from the lecture hall. Please go to the lecture hall to register attendance",
                );
              }
            },
            (err) => {
              console.error("Error getting location:", err);
              toast.warning("Location access is required for attendance", {
                description: "Please enable location check to proceed",
              });
            },
          );
        }

        // Calculate remaining time
        const now = new Date();
        const endTime = new Date(`${sessionData.date}T${sessionData.timeEnd}`);

        // Handle cross-day sessions: If end time is before start time, it means it ends the next day
        const startTime = new Date(
          `${sessionData.date}T${sessionData.timeStart}`,
        );
        if (endTime < startTime) {
          endTime.setDate(endTime.getDate() + 1);
        }

        const diff = Math.floor((endTime.getTime() - now.getTime()) / 1000);
        const remaining = Math.max(0, diff);

        console.log("Session Data Loaded:", {
          sessionCode,
          status: sessionData.status,
          now: now.toISOString(),
          endTime: endTime.toISOString(),
          diffSeconds: diff,
          remainingSeconds: remaining,
        });

        setTimer(remaining);
      } catch (err) {
        console.error("Error fetching data:", err);
        setError("Failed to load session or student data.");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [sessionCode]);

  useEffect(() => {
    if (timer !== null && timer > 0) {
      const interval = setInterval(() => {
        setTimer((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [timer]);

  useEffect(() => {
    // Only redirect if timer is explicitly 0
    if (timer === 0 && !loading && session) {
      const handleExpiry = async () => {
        if (session.status !== "ended") {
          try {
            console.log("Timer hit 0. Ending session...");
            await updateSession(session.id, { status: "ended" });
            setSession((prev) => (prev ? { ...prev, status: "ended" } : null));
            setError("This session has expired.");
          } catch (err) {
            console.error("Failed to end session:", err);
          }
        } else {
          setError("This session has ended.");
        }
      };
      handleExpiry();
    }
  }, [timer, loading, session]);

  useEffect(() => {
    if (!session?.latitude || !session?.longitude) return;

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const start = {
          latitude: session.latitude!,
          longitude: session.longitude!,
        };
        const end = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        const dist = haversine(start, end);
        setDistanceToVenue(dist);
      },
      (err) => console.error("Location watch error:", err),
      { enableHighAccuracy: true },
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [session]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const handleStudentSelect = () => {
    if (selectedStudent) {
      setStep("verify");
    }
  };

  const handleVerify = () => {
    setVerificationError(null);
    const student = students.find((s) => s.id === selectedStudent);
    if (!student) {
      setVerificationError("Student not found.");
      return;
    }

    // Check last 3 digits of matriculationNumber
    const lastThree = student.matriculationNumber.slice(-3);
    if (regNo === lastThree) {
      setStep("biometric");
    } else {
      setVerificationError(
        "Invalid registration number digits. Please try again.",
      );
    }
  };

  const getSelectedStudent = () => {
    const student = students.find((s) => s.id === selectedStudent);
    return (
      student || {
        name: "Student",
        matriculationNumber: regNo || "xxx",
      }
    );
  };

  const handleLeaveSession = () => {
    navigate.push("/attend");
  };

  const handleExportProof = () => {
    const student = getSelectedStudent() as any;
    const matric =
      student.matriculationNumber ||
      student.matricNumber ||
      student.regNo ||
      "unknown";

    const data = {
      student: student,
      session: session,
      time: new Date().toISOString(),
      sessionCode: sessionCode,
      status: "verified",
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-proof-${session?.sessionCode || sessionCode}-${matric}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Loader2 className="h-12 w-12 text-blue-600 animate-spin mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900">
            Loading Session...
          </h2>
          <p className="text-gray-500">
            Please wait while we retrieve the details.
          </p>
        </div>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 text-center px-4">
        <div className="max-w-md mx-auto">
          <div className="bg-red-100 p-4 rounded-full inline-block mb-4">
            <TriangleAlert className="h-8 w-8 text-red-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            Error Occurred
          </h2>
          <p className="text-gray-600 mb-6">
            {error || "Session could not be loaded."}
          </p>
          <button
            onClick={() => navigate.push("/attend")}
            className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors font-medium flex items-center mx-auto"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Entry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-linear-to-br from-gray-50 to-blue-50">
      {/* Header */}
      <div className="bg-white border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-blue-600 rounded-lg">
                <Fingerprint className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">
                  EduTrack Attendance
                </h1>
                <p className="text-sm text-gray-600">
                  Session: {session?.sessionCode}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-4">
              <div className="hidden md:flex items-center space-x-6">
                {/* Distance Indicator */}
                {distanceToVenue !== null && (
                  <div
                    className={`flex items-center space-x-2 px-3 py-1 rounded-full ${
                      distanceToVenue <= 30
                        ? "bg-green-100 text-green-700"
                        : "bg-red-100 text-red-700 border border-red-200"
                    }`}
                  >
                    <MapPin className="h-4 w-4" />
                    <span className="font-semibold text-sm">
                      {Math.round(distanceToVenue)}m away
                    </span>
                  </div>
                )}
                <div className="text-right">
                  <div className="text-sm text-gray-600">Time Remaining</div>
                  <div className="text-lg font-bold text-red-600">
                    {formatTime(timer ?? 0)}
                  </div>
                </div>
                <button
                  onClick={handleLeaveSession}
                  className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors flex items-center"
                >
                  <LogOut className="h-4 w-4 mr-2" />
                  Leave
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto">
          {/* Course Header */}
          <div className="bg-linear-to-r from-blue-600 to-purple-600 rounded-2xl text-white p-6 mb-8 shadow-lg">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <h2 className="text-2xl font-bold mb-2">
                  {session.courseCode}: {session.courseName}
                </h2>
                <div className="flex flex-wrap gap-4">
                  <div className="flex items-center space-x-2">
                    <User className="h-4 w-4" />
                    <span>Instructor</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Calendar className="h-4 w-4" />
                    <span>{session.date}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Clock className="h-4 w-4" />
                    <span>
                      {session.timeStart} - {session.timeEnd}
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <MapPin className="h-4 w-4" />
                    <span>Campus Location</span>
                  </div>
                </div>
              </div>
              <div className="bg-white/20 px-4 py-2 rounded-full">
                <span className="font-semibold">Session Active</span>
              </div>
            </div>
          </div>

          {/* Main Content */}
          <div className="grid lg:grid-cols-3 gap-8">
            {/* Left Column - Progress & Info */}
            <div className="lg:col-span-1 space-y-6">
              {/* Progress Steps */}
              <div className="bg-white rounded-xl shadow p-6">
                <h3 className="font-bold text-lg mb-4">Attendance Steps</h3>
                <div className="space-y-6">
                  {["select", "verify", "biometric", "success"].map(
                    (s, index) => {
                      const stepIndex = [
                        "select",
                        "verify",
                        "biometric",
                        "success",
                      ].indexOf(step);
                      const isCompleted = stepIndex > index;
                      const isCurrent = step === s;

                      return (
                        <div key={s} className="flex items-start space-x-4">
                          <div
                            className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                              isCompleted
                                ? "bg-green-100 text-green-600"
                                : isCurrent
                                  ? "bg-blue-100 text-blue-600"
                                  : "bg-gray-100 text-gray-400"
                            }`}
                          >
                            {isCompleted ? (
                              <CheckCircle className="h-5 w-5" />
                            ) : (
                              <span className="font-bold">{index + 1}</span>
                            )}
                          </div>
                          <div>
                            <div
                              className={`font-medium ${
                                isCurrent
                                  ? "text-blue-600"
                                  : isCompleted
                                    ? "text-green-600"
                                    : "text-gray-400"
                              }`}
                            >
                              {s === "select"
                                ? "Select Student"
                                : s === "verify"
                                  ? "Verify Identity"
                                  : s === "biometric"
                                    ? "Face Verification"
                                    : "Complete"}
                            </div>
                            <div className="text-sm text-gray-500 mt-1">
                              {s === "select"
                                ? "Choose your name from the list"
                                : s === "verify"
                                  ? "Enter your registration number"
                                  : s === "biometric"
                                    ? "Verify with facial recognition"
                                    : "Attendance confirmed"}
                            </div>
                          </div>
                        </div>
                      );
                    },
                  )}
                </div>
              </div>

              {/* Session Info */}
              <div className="bg-white rounded-xl shadow p-6">
                <h3 className="font-bold text-lg mb-4">Session Information</h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-gray-600">Session Code</span>
                    <span className="font-mono font-bold">
                      {session?.sessionCode}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-600">Total Students</span>
                    <span className="font-bold">{session.totalStudents}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-600">Time Remaining</span>
                    <span
                      className={`font-bold ${(timer ?? 0) < 60 ? "text-red-600" : "text-green-600"}`}
                    >
                      {formatTime(timer ?? 0)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Security Info */}
              <div className="bg-white rounded-xl shadow p-6">
                <div className="flex items-start space-x-3">
                  <Shield className="h-5 w-5 text-green-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold mb-1">Secure Verification</h4>
                    <p className="text-sm text-gray-600">
                      Your attendance is protected with end-to-end encryption
                      and facial recognition.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column - Main Flow */}
            <div className="lg:col-span-2">
              <div className="bg-white rounded-xl shadow overflow-hidden">
                {/* Step 1: Student Selection */}
                {step === "select" && (
                  <div className="p-8">
                    <div className="text-center mb-8">
                      <div className="p-3 bg-blue-100 rounded-full inline-block mb-4">
                        <Users className="h-6 w-6 text-blue-600" />
                      </div>
                      <h2 className="text-2xl font-bold text-gray-900 mb-2">
                        Select Your Identity
                      </h2>
                      <p className="text-gray-600">
                        Choose your name from the registered students list
                      </p>
                    </div>

                    <div className="mb-6">
                      <label className="block text-sm font-medium text-gray-700 mb-3">
                        Student Name
                      </label>
                      <div className="relative">
                        <select
                          value={selectedStudent}
                          onChange={(e) => setSelectedStudent(e.target.value)}
                          className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl appearance-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                        >
                          <option value="">Select your name...</option>
                          {students && students.length > 0 ? (
                            students.map((student: Student) => (
                              <option key={student.id} value={student.id}>
                                {student.name.toUpperCase()}
                              </option>
                            ))
                          ) : (
                            <option value="manual">
                              Enter details manually...
                            </option>
                          )}
                        </select>
                        <ChevronDown className="absolute right-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400 pointer-events-none" />
                      </div>
                    </div>

                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
                      <div className="flex items-start">
                        <AlertCircle className="h-5 w-5 text-blue-600 mt-0.5 mr-3 shrink-0" />
                        <div>
                          <h4 className="font-medium text-blue-900 mb-1">
                            Important Notice
                          </h4>
                          <p className="text-blue-800 text-sm">
                            Selecting another student&apos;s name is a violation
                            of academic integrity and may result in disciplinary
                            action.
                          </p>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={handleStudentSelect}
                      disabled={!selectedStudent}
                      className="w-full py-3 bg-linear-to-r from-blue-600 to-purple-600 text-white rounded-xl hover:from-blue-700 hover:to-purple-700 transition-all font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Continue to Verification
                    </button>
                  </div>
                )}

                {/* Step 2: Registration Verification */}
                {step === "verify" && (
                  <div className="p-8">
                    <div className="text-center mb-8">
                      <div className="p-3 bg-green-100 rounded-full inline-block mb-4">
                        <Fingerprint className="h-6 w-6 text-green-600" />
                      </div>
                      <h2 className="text-2xl font-bold text-gray-900 mb-2">
                        Verify Your Identity
                      </h2>
                      <p className="text-gray-600">
                        Confirm your registration number
                      </p>
                    </div>

                    <div className="mb-6 p-4 bg-gray-50 rounded-xl">
                      <p className="text-sm text-gray-600 mb-2">
                        Selected Student:
                      </p>
                      <p className="text-lg font-semibold text-gray-900">
                        {getSelectedStudent()?.name}
                      </p>
                    </div>

                    <div className="mb-6">
                      <label className="block text-sm font-medium text-gray-700 mb-3 text-center">
                        Last 3 Digits of Matric Number
                      </label>
                      <input
                        type="text"
                        maxLength={3}
                        value={regNo}
                        onChange={(e) => setRegNo(e.target.value)}
                        placeholder="e.g. 456"
                        className={`w-full px-4 py-3 border-2 ${verificationError ? "border-red-500" : "border-gray-300"} rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent text-center font-mono text-2xl tracking-widest`}
                      />
                      {verificationError && (
                        <p className="text-red-600 text-sm mt-2 text-center">
                          {verificationError}
                        </p>
                      )}
                      <p className="text-sm text-gray-500 mt-4 text-center">
                        Please enter the last three digits of your matriculation
                        number for security verification.
                      </p>
                    </div>

                    <div className="flex space-x-4">
                      <button
                        onClick={() => setStep("select")}
                        className="flex-1 py-3 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors font-medium"
                      >
                        Back
                      </button>
                      <button
                        onClick={handleVerify}
                        disabled={!regNo}
                        className="flex-1 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl hover:from-blue-700 hover:to-purple-700 transition-all font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Verify & Continue
                      </button>
                    </div>
                  </div>
                )}

                {/* Step 3: Face Verification */}
                {step === "biometric" && (
                  <div className="p-4 sm:p-8 relative">
                    <div className="text-center mb-6">
                      <div className="p-3 bg-purple-100 rounded-full inline-block mb-4">
                        <Camera className="h-6 w-6 text-purple-600" />
                      </div>
                      <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-2">
                        Face Verification
                      </h2>
                      <p className="text-gray-600 text-sm sm:text-base">
                        Position your face in the frame. Attendance registers automatically on match.
                      </p>
                    </div>

                    <div className="space-y-4">
                      <div
                        ref={containerRef}
                        className="relative w-full max-w-lg mx-auto aspect-[4/3] bg-black rounded-2xl overflow-hidden"
                      >
                        <video
                          ref={videoRef}
                          className="absolute inset-0 w-full h-full object-cover"
                          autoPlay
                          muted
                          playsInline
                        />
                        <canvas
                          ref={canvasRef}
                          className="absolute inset-0 w-full h-full"
                        />
                        <div className="absolute top-3 left-3 right-3 z-10">
                          <div
                            className={`text-xs sm:text-sm font-medium px-3 py-2 rounded-lg backdrop-blur ${
                              detectionInfo.matched
                                ? "bg-green-600/90 text-white"
                                : detectionInfo.label
                                  ? "bg-amber-500/90 text-white"
                                  : "bg-black/60 text-white"
                            }`}
                          >
                            {!modelsReady
                              ? "Loading models..."
                              : faceSetupError
                                ? faceSetupError
                                : detectionInfo.matched
                                  ? "Match found — registering attendance..."
                                  : detectionInfo.label
                                    ? `Detected: ${detectionInfo.label} (distance ${detectionInfo.distance.toFixed(2)}, need < ${MATCH_THRESHOLD})`
                                    : "No face detected — look at the camera"}
                          </div>
                        </div>
                      </div>

                      <div className="p-4 bg-gray-50 rounded-xl max-w-lg mx-auto">
                        <h4 className="font-medium text-gray-900 mb-2">
                          Verification Status
                        </h4>
                        <div className="space-y-2">
                          {verificationStatus === "idle" && !isSubmitting && (
                            <div className="flex items-center text-gray-700">
                              <div className="w-2 h-2 bg-yellow-500 rounded-full mr-2 animate-pulse" />
                              <span>Scanning for your face...</span>
                            </div>
                          )}
                          {verificationStatus === "success" && (
                            <div className="flex items-center text-green-700">
                              <CheckCircle className="h-5 w-5 mr-2" />
                              <span>Face verified successfully!</span>
                            </div>
                          )}
                          {verificationStatus === "failed" && (
                            <div className="flex items-center text-red-700">
                              <XCircle className="h-5 w-5 mr-2" />
                              <span>{verificationError || "Verification failed."}</span>
                            </div>
                          )}
                          {isSubmitting && (
                            <div className="flex items-center text-blue-700">
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              <span>Submitting attendance...</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => {
                          submittedRef.current = false;
                          setStep("verify");
                        }}
                        className="w-full max-w-lg mx-auto py-3 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors font-medium block"
                      >
                        Back to Previous Step
                      </button>
                    </div>
                  </div>
                )}

                {/* Step 4: Success */}
                {step === "success" && (
                  <div className="p-8 text-center">
                    <div className="p-4 bg-green-100 rounded-full inline-block mb-6">
                      <CheckCircle className="h-16 w-16 text-green-600" />
                    </div>

                    <h2 className="text-2xl font-bold text-gray-900 mb-3">
                      Attendance Confirmed!
                    </h2>
                    <p className="text-gray-600 mb-8">
                      Your attendance has been successfully recorded
                    </p>

                    <div className="bg-gray-50 rounded-xl p-6 mb-8 max-w-md mx-auto">
                      <div className="space-y-4">
                        <div className="flex justify-between items-center">
                          <span className="text-gray-600">Student</span>
                          <span className="font-semibold">
                            {getSelectedStudent()?.name}
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-gray-600">Reg. Number</span>
                          <span className="font-semibold font-mono">
                            {(getSelectedStudent() as any).matriculationNumber}
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-gray-600">Course</span>
                          <span className="font-semibold">
                            {session.courseCode}
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-gray-600">Time</span>
                          <span className="font-semibold">
                            {new Date().toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <button
                        onClick={handleLeaveSession}
                        className="w-full max-w-md mx-auto py-3 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors font-medium"
                      >
                        Return to Home
                      </button>
                    </div>

                    <div className="mt-8 p-4 bg-green-50 border border-green-200 rounded-xl max-w-md mx-auto">
                      <p className="text-green-800 text-sm">
                        Your attendance has been recorded in the system. You may
                        now close this window.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AttendancePortal;
