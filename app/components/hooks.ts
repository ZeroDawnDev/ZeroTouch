"use client";

import {
  useEffect,
  useState,
} from "react";

/* =========================================
   DOCUMENT VISIBILITY
========================================= */

export function useVisible() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const updateVisibility = () => {
      setVisible(!document.hidden);
    };

    updateVisibility();

    document.addEventListener(
      "visibilitychange",
      updateVisibility
    );

    return () => {
      document.removeEventListener(
        "visibilitychange",
        updateVisibility
      );
    };
  }, []);

  return visible;
}

/* =========================================
   ANIMATION TIMER
========================================= */

export function useTick(active: boolean) {
  const [time, setTime] = useState(0);

  useEffect(() => {
    if (!active) return;

    let id = 0;
    let last = 0;

    const start = performance.now();

    const animate = (now: number) => {
      if (now - last > 33) {
        last = now;

        setTime((now - start) / 1000);
      }

      id = requestAnimationFrame(animate);
    };

    id = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(id);
    };
  }, [active]);

  return time;
}

/* =========================================
   ACTIVE SECTION OBSERVER
========================================= */

export function useActive(ids: string[]) {
  const [active, setActive] = useState(
    ids[0] ?? ""
  );

  useEffect(() => {
    if (!ids.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActive(entry.target.id);
          }
        });
      },
      {
        rootMargin: "-45% 0px -50% 0px",
      }
    );

    ids.forEach((id) => {
      const element = document.getElementById(id);

      if (element) {
        observer.observe(element);
      }
    });

    return () => {
      observer.disconnect();
    };
  }, [ids]);

  return active;
}