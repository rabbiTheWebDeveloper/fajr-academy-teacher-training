'use client';

import { useRef, useState } from "react";
import { Loader2, Upload, X } from "lucide-react";
import { Avatar, Btn } from "@/components/kit";

export default function CloudinaryImageUpload({
  value = "",
  onChange,
  label = "ছবি",
  name = "",
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);

  const handleFile = async (file) => {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("শুধুমাত্র ছবি ফাইল (JPG, PNG, WEBP ইত্যাদি) নির্বাচন করুন।");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("ছবির সাইজ সর্বোচ্চ 5MB হতে পারে।");
      return;
    }

    setError(null);
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (res.ok && data.success && data.url) {
        onChange(data.url);
      } else {
        setError(data.message || "ছবি আপলোড ব্যর্থ হয়েছে। আবার চেষ্টা করুন।");
      }
    } catch {
      setError("সার্ভার ত্রুটি: ছবি আপলোড করা যায়নি।");
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setDragOver(false);
  };

  const pick = () => fileInputRef.current?.click();

  return (
    <div onDrop={handleDrop} onDragOver={handleDragOver} onDragLeave={handleDragLeave} className={`rounded-xl border border-dashed p-3.5 ${dragOver ? "border-brand bg-brand-soft" : "border-line"}`}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png, image/jpeg, image/jpg, image/webp"
        className="hidden"
        aria-label={label}
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) handleFile(e.target.files[0]);
          e.target.value = "";
        }}
      />
      <div className="flex flex-wrap items-center gap-3.5">
        <span className="relative">
          <Avatar name={name} src={value} size={56} />
          {uploading && (
            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 text-white">
              <Loader2 className="size-5 animate-spin" />
            </span>
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="k-lab !mb-0">{label}</div>
          <p className="k-hint">{uploading ? "আপলোড হচ্ছে…" : "JPG, PNG বা WEBP, সর্বোচ্চ ৫ MB"}</p>
        </div>
        <Btn size="sm" icon={Upload} onClick={pick} disabled={uploading}>
          {value ? "ছবি বদলান" : "ছবি বাছুন"}
        </Btn>
        {value && <Btn size="sm" icon={X} className="ic" onClick={() => onChange("")} disabled={uploading} aria-label="ছবি সরান" title="ছবি সরান" />}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm font-semibold text-bad">
          {error}
        </p>
      )}
    </div>
  );
}
