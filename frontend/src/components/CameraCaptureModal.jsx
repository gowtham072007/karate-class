import React, { useCallback, useEffect, useRef, useState } from "react";
import { Camera, RefreshCw, Check, RotateCcw, AlertTriangle, X } from "lucide-react";
import Modal from "./Modal";

export default function CameraCaptureModal({
  open,
  onClose,
  onUsePhoto,
  uploading = false,
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [facingMode, setFacingMode] = useState("environment"); // default rear camera on mobile
  const [starting, setStarting] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [capturedDataUrl, setCapturedDataUrl] = useState("");
  const [hasMultipleCameras, setHasMultipleCameras] = useState(true);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore track stop errors
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode) => {
      stopStream();
      setCameraError("");
      setStarting(true);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          "Camera access is not supported in this browser or requires a secure (HTTPS / localhost) connection."
        );
        setStarting(false);
        return;
      }

      try {
        let stream = null;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: mode },
              width: { ideal: 1280 },
              height: { ideal: 960 },
            },
            audio: false,
          });
        } catch {
          // Fallback if strict constraints fail on desktop webcams
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        if (navigator.mediaDevices.enumerateDevices) {
          try {
            const devs = await navigator.mediaDevices.enumerateDevices();
            const cams = devs.filter((d) => d.kind === "videoinput");
            setHasMultipleCameras(cams.length > 1);
          } catch {
            // keep toggle available on mobile browsers before permission grants labels
          }
        }
      } catch (err) {
        const name = err?.name || "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setCameraError(
            "Camera permission was denied. Please allow camera access in your browser settings or use Upload Photo instead."
          );
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setCameraError("No camera was found on this device.");
        } else if (name === "NotReadableError" || name === "TrackStartError") {
          setCameraError(
            "Camera is currently in use by another application. Close the other app and try again."
          );
        } else {
          setCameraError(err?.message || "Unable to open camera.");
        }
      } finally {
        setStarting(false);
      }
    },
    [stopStream]
  );

  useEffect(() => {
    if (!open) {
      stopStream();
      setCapturedDataUrl("");
      setCameraError("");
      return;
    }
    setCapturedDataUrl("");
    startCamera(facingMode);
    return () => {
      stopStream();
    };
  }, [open, facingMode, startCamera, stopStream]);

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const maxW = 1024;
    const scale = video.videoWidth > maxW ? maxW / video.videoWidth : 1;
    const w = Math.round(video.videoWidth * scale);
    const h = Math.round(video.videoHeight * scale);

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, w, h);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    setCapturedDataUrl(dataUrl);
    stopStream();
  };

  const handleRetake = () => {
    setCapturedDataUrl("");
    startCamera(facingMode);
  };

  const handleSwitchCamera = () => {
    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"));
  };

  const handleClose = () => {
    stopStream();
    setCapturedDataUrl("");
    onClose?.();
  };

  const handleConfirmUse = async () => {
    if (!capturedDataUrl) return;
    stopStream();
    await onUsePhoto?.(capturedDataUrl, `camera_${Date.now()}.jpg`);
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Take Student Photo"
      subtitle="Live camera capture (supports mobile rear/front & desktop cameras)"
      maxWidth="max-w-lg"
    >
      <div className="space-y-4">
        <div className="relative rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800 aspect-[4/3] flex items-center justify-center">
          {cameraError ? (
            <div className="p-6 text-center space-y-3 text-white">
              <div className="w-12 h-12 rounded-2xl bg-red-600/20 border border-red-500/40 text-red-400 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-red-300">Camera Unavailable</p>
              <p className="text-xs text-zinc-300 max-w-sm mx-auto leading-relaxed">
                {cameraError}
              </p>
              <button
                type="button"
                onClick={() => startCamera(facingMode)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-zinc-950 text-xs font-bold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retry Camera
              </button>
            </div>
          ) : capturedDataUrl ? (
            <img
              src={capturedDataUrl}
              alt="Captured student preview"
              className="w-full h-full object-cover"
            />
          ) : (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover ${
                  facingMode === "user" ? "scale-x-[-1]" : ""
                }`}
              />
              {starting && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-xs font-bold text-zinc-200">
                  Requesting camera access...
                </div>
              )}
              <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/65 text-white text-[10px] font-bold uppercase tracking-wider">
                {facingMode === "environment" ? "Rear Camera" : "Front Camera"}
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {capturedDataUrl ? (
            <>
              <button
                type="button"
                onClick={handleRetake}
                disabled={uploading}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Retake
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={uploading}
                  className="px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmUse}
                  disabled={uploading}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-extrabold cursor-pointer shadow-sm disabled:opacity-60"
                >
                  <Check className="w-4 h-4" />
                  {uploading ? "Saving Photo..." : "Use Photo"}
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleSwitchCamera}
                disabled={starting || !hasMultipleCameras && Boolean(cameraError)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Switch Camera ({facingMode === "environment" ? "Rear → Front" : "Front → Rear"})
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="inline-flex items-center gap-1 px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-semibold cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCapture}
                  disabled={starting || Boolean(cameraError)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-extrabold cursor-pointer shadow-sm disabled:opacity-50"
                >
                  <Camera className="w-4 h-4" />
                  Capture Photo
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
