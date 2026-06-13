"use client";

import { useRef, useState, useTransition } from "react";
import { Camera, CheckCircle2, Loader2, RotateCcw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sendShiftForm } from "./send-shift-form";

type Stage = "idle" | "preview" | "sending" | "success";

/** מקטין ודוחס את התמונה כדי שהשליחה תהיה מהירה ואמינה */
async function compressImage(file: File): Promise<Blob> {
  try {
    // imageOrientation: "from-image" מיישם את סיבוב ה-EXIF של הטלפון.
    // בלי זה createImageBitmap מתעלם מהסיבוב והתמונה נשלחת ל-AI שכובה על הצד.
    const bitmap = await createImageBitmap(file, {
      imageOrientation: "from-image",
    } as ImageBitmapOptions);
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.82)
    );
    return blob ?? file;
  } catch {
    // פורמט שהדפדפן לא יודע לדחוס - נשלח כמו שהוא
    return file;
  }
}

export function CameraCapture() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [stage, setStage] = useState<Stage>("idle");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageBlob, setImageBlob] = useState<Blob | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function reset() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setImageBlob(null);
    setErrorMsg(null);
    setStage("idle");
    if (inputRef.current) inputRef.current.value = "";
  }

  async function onFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    const compressed = await compressImage(file);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setImageBlob(compressed);
    setPreviewUrl(URL.createObjectURL(compressed));
    setStage("preview");
  }

  function send() {
    if (!imageBlob) return;
    setStage("sending");
    setErrorMsg(null);
    startTransition(async () => {
      const formData = new FormData();
      formData.append("image", imageBlob, "shift-form.jpg");
      const result = await sendShiftForm(formData);
      if (result.success) {
        setStage("success");
      } else {
        setErrorMsg(result.error ?? "אירעה שגיאה. נסו שוב.");
        setStage("preview");
      }
    });
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-8 p-6 w-full max-w-xl mx-auto">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={onFileSelected}
      />

      {stage === "idle" && (
        <>
          <h1 className="text-3xl font-black text-center">
            שליחת טופס משמרות
          </h1>
          <Button
            onClick={() => inputRef.current?.click()}
            className="w-full h-56 sm:h-64 text-3xl font-black flex-col gap-4 rounded-3xl shadow-xl active:scale-[0.98] transition-transform"
          >
            <Camera className="size-20" strokeWidth={1.8} />
            צלם טופס משמרות
          </Button>
          <p className="text-xl text-muted-foreground text-center leading-relaxed">
            לחצו על הכפתור הכחול, צלמו את דף השיבוץ -
            <br />
            והמערכת תשלח אותו אוטומטית.
          </p>
        </>
      )}

      {(stage === "preview" || stage === "sending") && previewUrl && (
        <>
          <h1 className="text-3xl font-black text-center">
            {stage === "sending" ? "שולח את הטופס..." : "האם התמונה ברורה?"}
          </h1>

          <div className="relative w-full rounded-2xl overflow-hidden border-4 border-border shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt="תצלום טופס המשמרות"
              className={`w-full h-auto ${stage === "sending" ? "opacity-40" : ""}`}
            />
            {stage === "sending" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4">
                <Loader2 className="size-20 animate-spin text-primary" />
                <span className="text-2xl font-black text-primary">
                  שולח...
                </span>
              </div>
            )}
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="text-destructive text-xl font-bold bg-destructive/10 rounded-lg p-4 text-center w-full"
            >
              {errorMsg}
            </p>
          )}

          {stage === "preview" && (
            <div className="flex flex-col gap-4 w-full">
              <Button
                onClick={send}
                className="h-20 text-2xl font-black rounded-2xl shadow-lg"
              >
                <Send className="size-8" />
                כן, שלח את הטופס
              </Button>
              <Button
                onClick={reset}
                variant="outline"
                className="h-16 text-xl font-bold rounded-2xl border-2"
              >
                <RotateCcw className="size-6" />
                לא, צלם שוב
              </Button>
            </div>
          )}
        </>
      )}

      {stage === "success" && (
        <>
          <CheckCircle2 className="size-32 text-green-600" strokeWidth={1.5} />
          <h1 className="text-4xl font-black text-center text-green-700">
            נשלח בהצלחה!
          </h1>
          <p className="text-xl text-muted-foreground text-center">
            טופס המשמרות ורשימת העובדים נשלחו לעיבוד.
          </p>
          <Button
            onClick={reset}
            className="h-16 w-full text-xl font-bold rounded-2xl"
          >
            סיום
          </Button>
        </>
      )}
    </div>
  );
}
