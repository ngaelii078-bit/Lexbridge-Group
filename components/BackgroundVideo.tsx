"use client";

import { useEffect, useRef } from "react";

/** The moving freight scene. It plays only while it is on screen, and holds on its first frame when the visitor asks for less motion. */
export default function BackgroundVideo() {
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const player = video.current;
    if (!player) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let onScreen = false;
    const updatePlayback = () => {
      if (reducedMotion.matches || document.hidden || !onScreen) player.pause();
      else void player.play().catch(() => {});
    };
    const watcher = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        updatePlayback();
      },
      { rootMargin: "240px 0px" },
    );
    watcher.observe(player);
    reducedMotion.addEventListener("change", updatePlayback);
    document.addEventListener("visibilitychange", updatePlayback);
    return () => {
      watcher.disconnect();
      reducedMotion.removeEventListener("change", updatePlayback);
      document.removeEventListener("visibilitychange", updatePlayback);
      player.pause();
    };
  }, []);

  return (
    <video ref={video} className="freight-video" poster="/hero/poster.webp" muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1}>
      <source src="/hero/background-video.mp4" type="video/mp4" />
    </video>
  );
}
