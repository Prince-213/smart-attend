"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useState } from "react";

const loginSchema = z.object({
  email: z
    .string()
    .min(1, { message: "Email is required" })
    .email({ message: "Please enter a valid email address" }),
  password: z
    .string()
    .min(4, { message: "Password must be at least 4 characters" })
    .max(50, { message: "Password must be less than 50 characters" }),
  rememberMe: z.boolean().optional(),
});

type LoginFormData = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") || "/dashboard";
  const queryError = searchParams.get("error");
  const [authError, setAuthError] = useState<string | null>(
    queryError === "supabase_unreachable"
      ? "Cannot reach Supabase. Check that your project is active and NEXT_PUBLIC_SUPABASE_URL is correct."
      : queryError === "supabase_not_configured"
        ? "Supabase is not configured. Check your .env keys."
        : null,
  );

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
      rememberMe: false,
    },
  });

  const onSubmit = async (data: LoginFormData) => {
    setAuthError(null);

    try {
      const supabase = createClient();
      const { data: sessionData, error } = await supabase.auth.signInWithPassword({
        email: data.email.trim(),
        password: data.password,
      });

      if (error) {
        let message = error.message;
        if (/invalid login credentials/i.test(message)) {
          message =
            "Invalid email or password. In Supabase: Authentication → Users — confirm the user exists, set the password again, and enable Auto Confirm (or disable Confirm email for this prototype).";
        } else if (/email not confirmed/i.test(message)) {
          message =
            "Email not confirmed. In Supabase Authentication → Users, open the user and confirm them (or disable Confirm email in Auth settings).";
        }
        setAuthError(message);
        setError("root", { type: "manual", message });
        return;
      }

      if (!sessionData.session) {
        setAuthError("Login succeeded but no session was created. Try again.");
        return;
      }

      // Hard navigation so auth cookies are present before middleware runs
      const safeRedirect =
        redirect.startsWith("/") && !redirect.startsWith("//")
          ? redirect
          : "/dashboard";
      window.location.assign(safeRedirect);
    } catch (err) {
      const message =
        err instanceof Error && /fetch|network|Failed to fetch/i.test(err.message)
          ? "Cannot reach Supabase. Your project URL may be wrong, paused, or deleted."
          : err instanceof Error
            ? err.message
            : "Login failed";
      setAuthError(message);
      setError("root", { type: "manual", message });
    }
  };

  return (
    <div className="flex h-screen w-full">
      <div className="w-full hidden md:inline-block relative">
        <Image
          src={"/images/dom-fou-YRMWVcdyhmI-unsplash.jpg"}
          alt=""
          fill
          className=" object-center object-cover bg-center bg-cover"
        />
      </div>

      <div className="w-full flex flex-col items-center justify-center p-4">
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="md:w-96 w-80 flex flex-col items-center justify-center"
          noValidate
        >
          <h2 className="text-4xl text-gray-900 font-medium">Admin Sign in</h2>
          <p className="text-base text-gray-500/90 mt-3">
            Sign in to manage students, sessions, and face data
          </p>

          <div className="flex items-center gap-4 w-full my-5">
            <div className="w-full h-px bg-gray-300/90"></div>
            <p className="w-full text-nowrap text-sm text-gray-500/90">
              Admin credentials
            </p>
            <div className="w-full h-px bg-gray-300/90"></div>
          </div>

          {(errors.root || authError) && (
            <div className="w-full bg-red-100 text-red-600 p-3 rounded-lg mb-4 text-sm text-center">
              {authError || errors.root?.message}
            </div>
          )}

          <div className="w-full mb-1">
            <div
              className={`flex items-center w-full bg-transparent border ${
                errors.email
                  ? "border-red-500 focus-within:border-red-500"
                  : "border-gray-300/60 focus-within:border-indigo-500"
              } h-12 rounded-full overflow-hidden pl-6 gap-2 transition-colors`}
            >
              <input
                type="email"
                placeholder="Email address"
                className="bg-transparent text-gray-500/80 placeholder-gray-500/80 outline-none text-sm w-full h-full"
                {...register("email")}
              />
            </div>
            {errors.email && (
              <p className="text-red-500 text-xs mt-1 ml-6">
                {errors.email.message}
              </p>
            )}
          </div>

          <div className="w-full mb-1">
            <div
              className={`flex items-center mt-6 w-full bg-transparent border ${
                errors.password
                  ? "border-red-500 focus-within:border-red-500"
                  : "border-gray-300/60 focus-within:border-indigo-500"
              } h-12 rounded-full overflow-hidden pl-6 gap-2 transition-colors`}
            >
              <input
                type="password"
                placeholder="Password"
                className="bg-transparent text-gray-500/80 placeholder-gray-500/80 outline-none text-sm w-full h-full"
                {...register("password")}
              />
            </div>
            {errors.password && (
              <p className="text-red-500 text-xs mt-1 ml-6">
                {errors.password.message}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-8 w-full h-11 rounded-full text-white bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-medium"
          >
            {isSubmitting ? "Logging in..." : "Login"}
          </button>
        </form>
      </div>
    </div>
  );
}
