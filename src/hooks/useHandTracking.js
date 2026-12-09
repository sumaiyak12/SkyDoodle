import { useEffect, useRef } from "react";
import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";

export function useHandTracking(videoRef, onFrame) {
  const cb = useRef(onFrame);
  cb.current = onFrame;

  useEffect(() => {
    let landmarker, raf, stream, stopped = false;

    (async () => {
      const fileset = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
      );
      landmarker = await HandLandmarker.createFromOptions(fileset, {
        baseOptions: {
          modelAssetPath:
            "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
          delegate: "GPU",
        },
        runningMode: "VIDEO",
        numHands: 1,
      });

      stream = await navigator.mediaDevices.getUserMedia({ video: true });
      const video = videoRef.current;
      video.srcObject = stream;
      await video.play();

      // smoothing state: a pinch only counts after 3 consecutive frames
      let pinchState = false, onFrames = 0, offFrames = 0;

      const loop = () => {
        if (stopped) return;
        if (video.readyState >= 2) {
          const res = landmarker.detectForVideo(video, performance.now());
          const hand = res.landmarks?.[0];
          if (hand) {
            const thumb = hand[4], index = hand[8];
            const raw = Math.hypot(thumb.x - index.x, thumb.y - index.y) < 0.05;
            if (raw) { onFrames++; offFrames = 0; } else { offFrames++; onFrames = 0; }
            if (onFrames >= 3) pinchState = true;
            if (offFrames >= 3) pinchState = false;
            cb.current({ x: 1 - index.x, y: index.y, pinching: pinchState });
          } else {
            pinchState = false; onFrames = 0; offFrames = 0;
            cb.current(null);
          }
        }
        raf = requestAnimationFrame(loop);
      };
      loop();
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      landmarker?.close();
    };
  }, [videoRef]);
}