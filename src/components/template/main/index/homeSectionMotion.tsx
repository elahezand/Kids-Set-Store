"use client";

import { useAnimate, useReducedMotion } from "motion/react";
import { useEffect, type ReactNode } from "react";

export default function HomeSectionMotion({ children }: { children: ReactNode }) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const section = scope.current;
    if (!section || reduceMotion || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entering = entries
          .filter(({ isIntersecting }) => isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top ||
            a.boundingClientRect.left - b.boundingClientRect.left);

        entering.forEach(({ target }, index) => {
          observer.unobserve(target);
          const isHeading = target.matches("h2");
          const isArticle = Boolean(target.closest(".home-section--articles"));
          const isClub = Boolean(target.closest(".home-section--club"));
          const direction = index % 2 === 0 ? -1 : 1;

          void animate(
            target,
            {
              y: [isHeading ? 14 : 28, 0],
              x: [!isHeading && (isArticle || isClub) ? direction * 6 : 0, 0],
              scale: [isHeading ? 1 : 0.99, 1],
              opacity: [isHeading ? 0.72 : 0.57, 1],
            },
            {
              duration: isHeading ? 0.46 : 0.58,
              delay: isHeading ? 0 : Math.min(index, 4) * 0.045,
              ease: [0.22, 1, 0.36, 1],
            },
          );
        });
      },
      { rootMargin: "-72px 0px -14% 0px", threshold: 0 },
    );

    section.querySelectorAll("h2, article, [data-home-item]").forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [animate, reduceMotion, scope]);

  return <div ref={scope}>{children}</div>;
}
