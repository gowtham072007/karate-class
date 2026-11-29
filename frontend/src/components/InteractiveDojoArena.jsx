import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";

function KarateFighter({
  side = "left", // "left" (male) | "right" (female)
  accent = "red", // "red" | "blue"
  compact = false,
}) {
  const isRight = side === "right";
  const accentColor = accent === "blue" ? "#3b82f6" : "#ef4444";
  const accentGlow =
    accent === "blue" ? "rgba(59, 130, 246, 0.55)" : "rgba(239, 68, 68, 0.55)";

  const containerRef = useRef(null);
  const fighterRootRef = useRef(null);
  const floorShadowRef = useRef(null);
  const torsoRef = useRef(null);
  const headRef = useRef(null);
  const ponytailRef = useRef(null);
  const frontArmRef = useRef(null);
  const frontForearmRef = useRef(null);
  const backArmRef = useRef(null);
  const backForearmRef = useRef(null);
  const frontLegRef = useRef(null);
  const frontShinRef = useRef(null);
  const backLegRef = useRef(null);
  const beltLeftRef = useRef(null);
  const beltRightRef = useRef(null);
  const punchTrailRef = useRef(null);
  const kickTrailRef = useRef(null);
  const impactRef = useRef(null);

  const idleTlRef = useRef(null);
  const actionTlRef = useRef(null);
  const activeMoveRef = useRef("idle"); // "idle" | "punch" | "kick"
  const lastMovePosRef = useRef({ x: 0, y: 0 });
  const lastTriggerTimeRef = useRef(0);
  const touchTimerRef = useRef(null);
  const [badgeText, setBadgeText] = useState("");

  // Start subtle idle martial-arts fighting stance loop
  const startIdleLoop = () => {
    idleTlRef.current?.kill();
    const tl = gsap.timeline({ repeat: -1, yoyo: true });
    tl.to(
      fighterRootRef.current,
      { y: -6, duration: 0.95, ease: "sine.inOut" },
      0
    )
      .to(
        frontArmRef.current,
        { rotation: -5, duration: 0.95, ease: "sine.inOut" },
        0
      )
      .to(
        backArmRef.current,
        { rotation: 4, duration: 0.95, ease: "sine.inOut" },
        0
      )
      .to(
        beltLeftRef.current,
        { rotation: 7, duration: 0.95, ease: "sine.inOut" },
        0
      )
      .to(
        beltRightRef.current,
        { rotation: -8, duration: 0.95, ease: "sine.inOut" },
        0
      );
    if (ponytailRef.current) {
      tl.to(
        ponytailRef.current,
        { rotation: 6, duration: 0.95, ease: "sine.inOut" },
        0
      );
    }
    idleTlRef.current = tl;
  };

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Configure anatomical joint pivots
      gsap.set(fighterRootRef.current, { transformOrigin: "170px 395px" });
      gsap.set(torsoRef.current, { transformOrigin: "165px 235px" });
      gsap.set(headRef.current, { transformOrigin: "168px 108px" });
      if (ponytailRef.current) {
        gsap.set(ponytailRef.current, { transformOrigin: "145px 76px" });
      }
      gsap.set(frontArmRef.current, { transformOrigin: "184px 136px" });
      gsap.set(frontForearmRef.current, { transformOrigin: "212px 176px" });
      gsap.set(backArmRef.current, { transformOrigin: "148px 138px" });
      gsap.set(backForearmRef.current, { transformOrigin: "136px 182px" });
      gsap.set(frontLegRef.current, { transformOrigin: "184px 238px" });
      gsap.set(frontShinRef.current, { transformOrigin: "208px 312px" });
      gsap.set(backLegRef.current, { transformOrigin: "152px 240px" });
      gsap.set(beltLeftRef.current, { transformOrigin: "174px 222px" });
      gsap.set(beltRightRef.current, { transformOrigin: "180px 222px" });
      gsap.set([punchTrailRef.current, kickTrailRef.current, impactRef.current], {
        opacity: 0,
        scale: 0.6,
        transformOrigin: "center center",
      });

      startIdleLoop();
    }, containerRef);

    // Subtle approach reaction when cursor moves near the fighter
    const onGlobalMove = (e) => {
      if (activeMoveRef.current !== "idle" || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      const maxRange = 420;

      if (dist < maxRange) {
        const proximity = 1 - dist / maxRange; // 0..1
        const lean = Math.max(-1, Math.min(1, dx / 280)) * (isRight ? -1 : 1);
        const tiltY = Math.max(-1, Math.min(1, dy / 260));
        gsap.to(torsoRef.current, {
          rotation: proximity * 4 + lean * 3,
          x: proximity * 8,
          duration: 0.3,
          overwrite: "auto",
        });
        gsap.to(headRef.current, {
          rotation: tiltY * 5 + lean * 4,
          duration: 0.28,
          overwrite: "auto",
        });
        gsap.to(frontArmRef.current, {
          x: proximity * 6,
          duration: 0.25,
          overwrite: "auto",
        });
      } else {
        gsap.to([torsoRef.current, headRef.current, frontArmRef.current], {
          x: 0,
          duration: 0.45,
          overwrite: "auto",
        });
      }
    };

    window.addEventListener("mousemove", onGlobalMove, { passive: true });
    return () => {
      window.removeEventListener("mousemove", onGlobalMove);
      clearTimeout(touchTimerRef.current);
      ctx.revert();
    };
  }, [isRight]);

  const returnToStance = () => {
    activeMoveRef.current = "idle";
    setBadgeText("");
    actionTlRef.current?.kill();

    const tl = gsap.timeline({
      onComplete: () => {
        if (activeMoveRef.current === "idle") startIdleLoop();
      },
    });
    tl.to(
      [
        fighterRootRef.current,
        torsoRef.current,
        headRef.current,
        frontArmRef.current,
        frontForearmRef.current,
        backArmRef.current,
        backForearmRef.current,
        frontLegRef.current,
        frontShinRef.current,
        backLegRef.current,
        beltLeftRef.current,
        beltRightRef.current,
      ],
      {
        x: 0,
        y: 0,
        rotation: 0,
        scale: 1,
        filter: "blur(0px)",
        duration: 0.42,
        ease: "power3.out",
      },
      0
    )
      .to(
        floorShadowRef.current,
        { scaleX: 1, x: 0, opacity: 0.55, duration: 0.4, ease: "power2.out" },
        0
      )
      .to(
        [punchTrailRef.current, kickTrailRef.current, impactRef.current],
        { opacity: 0, scale: 0.5, duration: 0.2 },
        0
      );

    if (ponytailRef.current) {
      tl.to(ponytailRef.current, { rotation: 0, duration: 0.4, ease: "power2.out" }, 0);
    }
    actionTlRef.current = tl;
  };

  const performPunch = () => {
    activeMoveRef.current = "punch";
    setBadgeText("OI-ZUKI • PUNCH");
    idleTlRef.current?.kill();
    actionTlRef.current?.kill();

    const tl = gsap.timeline();

    // Reset legs quickly if transitioning from a kick
    tl.to(
      [frontLegRef.current, frontShinRef.current, backLegRef.current],
      { rotation: 0, x: 0, y: 0, duration: 0.14, ease: "power2.out" },
      0
    )
      // Explosive lunge & hip snap
      .to(
        fighterRootRef.current,
        { x: 26, y: 4, duration: 0.16, ease: "power3.out" },
        0
      )
      .to(
        floorShadowRef.current,
        { x: 22, scaleX: 1.15, opacity: 0.7, duration: 0.16 },
        0
      )
      .to(
        torsoRef.current,
        { rotation: 11, x: 8, duration: 0.16, ease: "power3.out" },
        0
      )
      .to(
        headRef.current,
        { rotation: -4, x: 6, duration: 0.16, ease: "power2.out" },
        0
      )
      // Lead arm snaps straight out into full karate punch with motion blur
      .to(
        frontArmRef.current,
        {
          rotation: -36,
          x: 16,
          y: -8,
          filter: "blur(1.2px)",
          duration: 0.13,
          ease: "power4.out",
        },
        0
      )
      .to(
        frontForearmRef.current,
        { rotation: 48, x: 18, y: -12, duration: 0.13, ease: "power4.out" },
        0
      )
      // Opposite arm snaps back to hip (Hikite)
      .to(
        backArmRef.current,
        { rotation: 28, x: -16, y: 8, duration: 0.15, ease: "power3.out" },
        0
      )
      .to(
        backForearmRef.current,
        { rotation: -22, x: -8, duration: 0.15, ease: "power3.out" },
        0
      )
      // Belt tails whip back
      .to(
        [beltLeftRef.current, beltRightRef.current],
        { rotation: 22, duration: 0.16, ease: "power2.out" },
        0
      )
      // Clear motion blur at kime lock & fire shockwave burst
      .to(
        frontArmRef.current,
        { filter: "blur(0px)", duration: 0.12 },
        0.13
      )
      .fromTo(
        punchTrailRef.current,
        { opacity: 0.95, scaleX: 0.4, x: -24 },
        { opacity: 0, scaleX: 1.25, x: 18, duration: 0.36, ease: "power2.out" },
        0.06
      )
      .fromTo(
        impactRef.current,
        { opacity: 1, scale: 0.25, x: 292, y: 122 },
        { opacity: 0, scale: 1.45, duration: 0.42, ease: "power2.out" },
        0.09
      );

    if (ponytailRef.current) {
      tl.to(ponytailRef.current, { rotation: 24, duration: 0.18, ease: "power2.out" }, 0);
    }

    actionTlRef.current = tl;
  };

  const performKick = () => {
    activeMoveRef.current = "kick";
    setBadgeText("MAWASHI-GERI • KICK");
    idleTlRef.current?.kill();
    actionTlRef.current?.kill();

    const tl = gsap.timeline();

    // Reset arms to tight high guard
    tl.to(
      [frontArmRef.current, frontForearmRef.current, backArmRef.current, backForearmRef.current],
      { rotation: -10, x: 0, y: -6, filter: "blur(0px)", duration: 0.14, ease: "power2.out" },
      0
    )
      // Torso counter-leans back for high kick balance
      .to(
        fighterRootRef.current,
        { x: 14, y: -10, duration: 0.18, ease: "power2.out" },
        0
      )
      .to(
        floorShadowRef.current,
        { scaleX: 0.85, x: -6, opacity: 0.45, duration: 0.18 },
        0
      )
      .to(
        torsoRef.current,
        { rotation: -18, x: -12, duration: 0.18, ease: "power3.out" },
        0
      )
      .to(
        headRef.current,
        { rotation: 10, x: -8, duration: 0.18, ease: "power2.out" },
        0
      )
      // Supporting leg bends slightly
      .to(
        backLegRef.current,
        { rotation: -6, y: 4, duration: 0.18, ease: "power2.out" },
        0
      )
      // Kicking leg chambers & snaps into high roundhouse/side kick
      .to(
        frontLegRef.current,
        {
          rotation: -86,
          x: 12,
          y: -18,
          filter: "blur(1.4px)",
          duration: 0.16,
          ease: "power4.out",
        },
        0.02
      )
      .to(
        frontShinRef.current,
        { rotation: 18, x: 8, y: -10, duration: 0.16, ease: "power4.out" },
        0.02
      )
      // Belt whips dramatically
      .to(
        beltLeftRef.current,
        { rotation: -26, duration: 0.18, ease: "power2.out" },
        0
      )
      .to(
        beltRightRef.current,
        { rotation: 28, duration: 0.18, ease: "power2.out" },
        0
      )
      .to(
        frontLegRef.current,
        { filter: "blur(0px)", duration: 0.14 },
        0.18
      )
      .fromTo(
        kickTrailRef.current,
        { opacity: 0.95, scale: 0.65, rotation: -15 },
        { opacity: 0, scale: 1.25, rotation: 14, duration: 0.4, ease: "power2.out" },
        0.08
      )
      .fromTo(
        impactRef.current,
        { opacity: 1, scale: 0.25, x: 306, y: 158 },
        { opacity: 0, scale: 1.55, duration: 0.45, ease: "power2.out" },
        0.12
      );

    if (ponytailRef.current) {
      tl.to(ponytailRef.current, { rotation: -22, duration: 0.2, ease: "power2.out" }, 0);
    }

    actionTlRef.current = tl;
  };

  const handleMouseEnter = (e) => {
    lastMovePosRef.current = { x: e.clientX, y: e.clientY };
    lastTriggerTimeRef.current = Date.now();
    performPunch();
  };

  const handleMouseMove = (e) => {
    const now = Date.now();
    if (now - lastTriggerTimeRef.current < 320) return;

    const dx = e.clientX - lastMovePosRef.current.x;
    const dy = e.clientY - lastMovePosRef.current.y;
    const movedDist = Math.hypot(dx, dy);

    if (movedDist < 42) return;

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const relY = (e.clientY - rect.top) / rect.height;

    lastMovePosRef.current = { x: e.clientX, y: e.clientY };
    lastTriggerTimeRef.current = now;

    // Moving cursor to lower/another area triggers a Kick; upper area alternates back to Punch
    if (relY > 0.48 || activeMoveRef.current === "punch") {
      performKick();
    } else {
      performPunch();
    }
  };

  const handleMouseLeave = () => {
    returnToStance();
  };

  const handleTouchOrClick = () => {
    clearTimeout(touchTimerRef.current);
    const nextAction = activeMoveRef.current === "punch" ? "kick" : "punch";
    if (nextAction === "punch") performPunch();
    else performKick();

    touchTimerRef.current = setTimeout(() => {
      returnToStance();
    }, 850);
  };

  return (
    <div
      ref={containerRef}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={handleTouchOrClick}
      role="button"
      tabIndex={0}
      aria-label={
        isRight
          ? "Interactive Female Karate Fighter — hover or tap for punch and kick"
          : "Interactive Male Karate Fighter — hover or tap for punch and kick"
      }
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleTouchOrClick();
        }
      }}
      className={`pointer-events-auto relative select-none cursor-pointer group ${
        compact
          ? "w-48 sm:w-64 md:w-72 lg:w-80 xl:w-[360px]"
          : "w-44 sm:w-60 md:w-72 lg:w-84 xl:w-[390px]"
      }`}
    >
      {/* Subtle interactive action label */}
      <div
        className={`absolute top-2 ${
          isRight ? "right-4" : "left-4"
        } z-20 pointer-events-none transition-all duration-200 ${
          badgeText ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-1 group-hover:opacity-80"
        }`}
      >
        <span
          className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest text-white border shadow-lg backdrop-blur-sm"
          style={{
            backgroundColor: "rgba(9,9,11,0.82)",
            borderColor: accentColor,
            boxShadow: `0 0 14px ${accentGlow}`,
          }}
        >
          {badgeText || "Hover / Tap Fighter"}
        </span>
      </div>

      {/* Articulated Karate Fighter SVG Rig */}
      <svg
        viewBox="0 0 360 440"
        className="w-full h-auto overflow-visible"
        style={{
          transform: isRight ? "scaleX(-1)" : undefined,
          filter: `drop-shadow(0 18px 28px rgba(0,0,0,0.85)) drop-shadow(0 0 18px ${accentGlow})`,
        }}
      >
        <defs>
          <linearGradient id={`giLight-${side}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="55%" stopColor="#e4e4e7" />
            <stop offset="100%" stopColor="#a1a1aa" />
          </linearGradient>
          <linearGradient id={`giShadow-${side}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#d4d4d8" />
            <stop offset="100%" stopColor="#71717a" />
          </linearGradient>
          <linearGradient id={`skinGrad-${side}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f3c6a5" />
            <stop offset="100%" stopColor="#c98a63" />
          </linearGradient>
          <linearGradient id={`beltGrad-${side}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#27272a" />
            <stop offset="100%" stopColor="#09090b" />
          </linearGradient>
          <radialGradient id={`impactGlow-${side}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="40%" stopColor={accentColor} stopOpacity="0.85" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Ground Shadow */}
        <ellipse
          ref={floorShadowRef}
          cx="170"
          cy="402"
          rx="86"
          ry="16"
          fill="rgba(0,0,0,0.65)"
        />

        {/* Kick Crescent Wind Arc */}
        <g ref={kickTrailRef}>
          <path
            d="M 215 265 Q 325 225 322 140 Q 290 212 205 244 Z"
            fill={accentColor}
            opacity="0.55"
          />
          <path
            d="M 235 250 Q 332 210 330 132"
            stroke="#ffffff"
            strokeWidth="3.5"
            strokeLinecap="round"
            fill="none"
            opacity="0.85"
          />
        </g>

        {/* Punch Motion Streak */}
        <g ref={punchTrailRef}>
          <line
            x1="196"
            y1="138"
            x2="322"
            y2="132"
            stroke="#ffffff"
            strokeWidth="4"
            strokeLinecap="round"
            opacity="0.9"
          />
          <line
            x1="184"
            y1="150"
            x2="306"
            y2="146"
            stroke={accentColor}
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.75"
          />
          <line
            x1="192"
            y1="126"
            x2="294"
            y2="122"
            stroke="#ffffff"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.65"
          />
        </g>

        {/* ROOT ARTICULATED FIGHTER RIG */}
        <g ref={fighterRootRef}>
          {/* BACK LEG (Supporting leg) */}
          <g ref={backLegRef}>
            <path
              d="M 138 232 L 166 238 L 138 320 L 106 312 Z"
              fill={`url(#giShadow-${side})`}
              stroke="#52525b"
              strokeWidth="1.2"
            />
            <path
              d="M 106 312 L 138 320 L 116 384 L 88 378 Z"
              fill={`url(#giShadow-${side})`}
              stroke="#52525b"
              strokeWidth="1.2"
            />
            {/* Back Bare Foot */}
            <path
              d="M 90 378 L 114 383 L 122 397 L 82 397 Q 80 386 90 378 Z"
              fill={`url(#skinGrad-${side})`}
            />
          </g>

          {/* FRONT LEG (Articulated for High Kick) */}
          <g ref={frontLegRef}>
            {/* Thigh */}
            <path
              d="M 166 232 L 204 234 L 224 312 L 188 318 Z"
              fill={`url(#giLight-${side})`}
              stroke="#a1a1aa"
              strokeWidth="1.2"
            />
            {/* Shin + Foot */}
            <g ref={frontShinRef}>
              <path
                d="M 188 314 L 224 310 L 236 382 L 202 386 Z"
                fill={`url(#giLight-${side})`}
                stroke="#a1a1aa"
                strokeWidth="1.2"
              />
              <path
                d="M 204 384 L 234 381 L 254 396 L 204 397 Z"
                fill={`url(#skinGrad-${side})`}
              />
            </g>
          </g>

          {/* BACK ARM (Chamber / Guard) */}
          <g ref={backArmRef}>
            <path
              d="M 134 128 L 160 132 L 150 186 L 124 180 Z"
              fill={`url(#giShadow-${side})`}
              stroke="#52525b"
              strokeWidth="1.2"
            />
            <g ref={backForearmRef}>
              <path
                d="M 124 178 L 150 184 L 180 162 L 168 144 Z"
                fill={`url(#giShadow-${side})`}
                stroke="#52525b"
                strokeWidth="1.2"
              />
              {/* Guard Fist */}
              <circle cx="178" cy="152" r="11" fill={`url(#skinGrad-${side})`} />
            </g>
          </g>

          {/* TORSO, GI JACKET & BLACK BELT */}
          <g ref={torsoRef}>
            {/* Karate Gi Jacket */}
            <path
              d="M 138 118 L 196 118 L 206 238 L 132 236 Z"
              fill={`url(#giLight-${side})`}
              stroke="#a1a1aa"
              strokeWidth="1.5"
            />
            {/* Gi Crossed Lapel */}
            <path
              d="M 150 118 L 176 178 L 188 118"
              fill="none"
              stroke="#52525b"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M 156 118 L 176 178 L 194 118"
              fill="#e4e4e7"
              stroke="#71717a"
              strokeWidth="1.5"
            />
            {/* Neck & Collar Skin */}
            <path
              d="M 158 104 L 180 104 L 176 154 L 164 154 Z"
              fill={`url(#skinGrad-${side})`}
            />

            {/* Flowing Black Belt Tails */}
            <path
              ref={beltLeftRef}
              d="M 168 218 L 178 220 L 160 286 L 146 282 Z"
              fill={`url(#beltGrad-${side})`}
            />
            <path
              ref={beltRightRef}
              d="M 176 218 L 186 218 L 206 286 L 192 290 Z"
              fill={`url(#beltGrad-${side})`}
            />
            {/* Red Rank Tip on Belt */}
            <path
              d="M 193 279 L 205 276 L 206 286 L 192 290 Z"
              fill={accentColor}
              opacity="0.9"
            />

            {/* Black Belt Waist Wrap & Knot */}
            <rect
              x="133"
              y="206"
              width="72"
              height="15"
              rx="4"
              fill={`url(#beltGrad-${side})`}
            />
            <circle cx="176" cy="214" r="9" fill="#09090b" stroke="#27272a" strokeWidth="2" />

            {/* HEAD */}
            <g ref={headRef}>
              {/* Female High Ponytail on right fighter */}
              {isRight && (
                <path
                  ref={ponytailRef}
                  d="M 148 74 Q 112 62 104 106 Q 124 98 148 86 Z"
                  fill="#18181b"
                />
              )}
              {/* Face */}
              <ellipse
                cx="170"
                cy="84"
                rx="20"
                ry="24"
                fill={`url(#skinGrad-${side})`}
              />
              {/* Hair */}
              {isRight ? (
                <path
                  d="M 149 82 Q 150 56 174 58 Q 190 60 190 78 Q 176 66 154 78 Z"
                  fill="#18181b"
                />
              ) : (
                <path
                  d="M 150 82 Q 148 56 172 56 Q 192 58 190 76 Q 174 68 156 76 Z"
                  fill="#18181b"
                />
              )}
              {/* Focused Brow & Eye */}
              <path
                d="M 174 79 L 186 77"
                stroke="#18181b"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <circle cx="180" cy="83" r="2" fill="#18181b" />
            </g>

            {/* FRONT ARM (Snaps into Straight Punch on Hover) */}
            <g ref={frontArmRef}>
              {/* Upper Sleeve */}
              <path
                d="M 176 122 L 202 128 L 220 174 L 194 182 Z"
                fill={`url(#giLight-${side})`}
                stroke="#a1a1aa"
                strokeWidth="1.2"
              />
              <g ref={frontForearmRef}>
                {/* Forearm Sleeve */}
                <path
                  d="M 196 174 L 220 170 L 258 156 L 252 138 Z"
                  fill={`url(#giLight-${side})`}
                  stroke="#a1a1aa"
                  strokeWidth="1.2"
                />
                {/* Punching Fist */}
                <rect
                  x="252"
                  y="134"
                  width="24"
                  height="20"
                  rx="7"
                  fill={`url(#skinGrad-${side})`}
                />
              </g>
            </g>
          </g>
        </g>

        {/* IMPACT SHOCKWAVE BURST */}
        <g ref={impactRef}>
          <circle cx="0" cy="0" r="34" fill={`url(#impactGlow-${side})`} />
          <circle
            cx="0"
            cy="0"
            r="26"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2.5"
          />
          <circle
            cx="0"
            cy="0"
            r="38"
            fill="none"
            stroke={accentColor}
            strokeWidth="2"
            strokeDasharray="6 6"
          />
        </g>
      </svg>
    </div>
  );
}

export default function InteractiveDojoArena({
  leftAccent = "red",
  rightAccent = "red",
  compact = false,
}) {
  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 overflow-hidden flex items-end justify-between px-1 sm:px-6 lg:px-12 pb-2 sm:pb-6"
      aria-label="Interactive Karate Fighters Arena"
    >
      {/* Left Male Karate Fighter */}
      <div className="pointer-events-none flex items-end">
        <KarateFighter side="left" accent={leftAccent} compact={compact} />
      </div>

      {/* Right Female Karate Fighter */}
      <div className="pointer-events-none flex items-end">
        <KarateFighter side="right" accent={rightAccent} compact={compact} />
      </div>
    </div>
  );
}
