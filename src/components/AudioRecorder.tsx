"use client";

import { useEffect, useRef, useState } from "react";
import {
  Microphone,
  Stop,
  Trash,
  ArrowCounterClockwise,
  Waveform,
} from "@phosphor-icons/react";

interface AudioRecorderProps {
  audioBlob: Blob | null;
  audioDuration: number;
  onAudioReady: (blob: Blob | null, durationSeconds: number) => void;
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const secs = (seconds % 60).toString().padStart(2, "0");
  return `${mins}:${secs}`;
}

export function AudioRecorder({
  audioBlob,
  audioDuration,
  onAudioReady,
}: AudioRecorderProps) {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedRef = useRef(0);

  useEffect(() => {
    if (!audioBlob) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(audioBlob);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [audioBlob]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  async function startRecording() {
    setError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setError(
        "Seu navegador não suporta gravação de áudio direta neste dispositivo."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg",
      ];
      const mimeType = preferredTypes.find((type) =>
        MediaRecorder.isTypeSupported(type)
      );

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      elapsedRef.current = 0;
      setElapsed(0);

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        if (blob.size > 0) {
          onAudioReady(blob, Math.max(1, elapsedRef.current));
        }
        setRecording(false);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);

      timerRef.current = setInterval(() => {
        elapsedRef.current += 1;
        setElapsed(elapsedRef.current);
      }, 1000);
    } catch {
      setError(
        "Permita o acesso ao microfone no navegador para gravar sua história."
      );
    }
  }

  function stopRecording() {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
  }

  function clearRecording() {
    onAudioReady(null, 0);
    setElapsed(0);
  }

  return (
    <div className="rounded-[20px] bg-surface border border-border p-6 text-center space-y-5 shadow-[var(--shadow-album)]">
      {!previewUrl ? (
        <>
          <div className="space-y-1">
            <p className="text-xl font-bold text-on-surface">
              {recording ? "Estou ouvindo a sua história..." : "Conte a história desta peça"}
            </p>
            <p className="text-base text-on-surface-muted">
              {recording
                ? "Fale com calma. Quando terminar, toque no botão abaixo para parar."
                : "Toque no botão abaixo e fale de quem era e o que você lembra."}
            </p>
          </div>

          <div className="flex flex-col items-center gap-4 py-2">
            {recording ? (
              <>
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-recording/15 text-recording font-bold text-xl">
                  <Waveform size={24} weight="bold" className="animate-pulse" />
                  <span>{formatTimer(elapsed)}</span>
                </div>
                <button
                  type="button"
                  onClick={stopRecording}
                  className="h-24 w-24 rounded-full bg-recording hover:bg-recording-hover active:scale-[0.96] text-on-recording flex items-center justify-center shadow-[var(--shadow-album-lg)] ring-8 ring-recording/20 transition cursor-pointer"
                  aria-label="Parar gravação"
                >
                  <Stop size={40} weight="fill" />
                </button>
                <span className="text-base font-bold text-recording">
                  Toque para parar
                </span>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={startRecording}
                  className="h-24 w-24 rounded-full bg-recording hover:bg-recording-hover active:scale-[0.96] text-on-recording flex items-center justify-center shadow-[var(--shadow-album-lg)] transition cursor-pointer"
                  aria-label="Começar a gravar áudio"
                >
                  <Microphone size={42} weight="fill" />
                </button>
                <span className="text-base font-bold text-on-surface">
                  Toque para gravar sua voz
                </span>
              </>
            )}
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-center gap-2 text-success font-bold text-lg">
            <Waveform size={24} weight="fill" />
            <span>Áudio gravado ({formatTimer(audioDuration)})</span>
          </div>

          <audio controls src={previewUrl} className="w-full" />

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                clearRecording();
                void startRecording();
              }}
              className="h-14 rounded-[14px] bg-surface-muted hover:bg-border/60 text-on-surface font-bold text-base flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <ArrowCounterClockwise size={20} weight="bold" />
              <span>Gravar de novo</span>
            </button>
            <button
              type="button"
              onClick={clearRecording}
              className="h-14 rounded-[14px] border border-recording/30 bg-recording/10 hover:bg-recording/20 text-recording font-bold text-base flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Trash size={20} weight="bold" />
              <span>Apagar áudio</span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="rounded-[12px] bg-recording/10 border border-recording/30 px-4 py-3 text-base font-bold text-recording">
          {error}
        </p>
      )}
    </div>
  );
}
