"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

export default function AuthModal() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const handler = () => setShow(true);
    window.addEventListener("auth-required", handler);
    return () => window.removeEventListener("auth-required", handler);
  }, []);

  if (!show) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(0,0,0,0.6)",
        backdropFilter: "blur(6px)",
      }}
      onClick={() => setShow(false)}
    >
      <div
        style={{
          background: "var(--bg-primary, #1a1a2e)",
          border: "1px solid var(--glass-border, rgba(255,255,255,0.1))",
          borderRadius: "16px",
          padding: "32px 28px",
          maxWidth: "340px",
          width: "90%",
          textAlign: "center",
          position: "relative",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          onClick={() => setShow(false)}
          aria-label="Close"
          style={{
            position: "absolute",
            top: 12,
            right: 12,
            background: "none",
            border: "none",
            color: "var(--text-secondary, #888)",
            fontSize: "1.2rem",
            cursor: "pointer",
            padding: "4px",
            lineHeight: 1,
          }}
        >
          ✕
        </button>

        {/* Icon */}
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: "50%",
            background: "var(--accent)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 16px",
          }}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="28"
            height="28"
            fill="white"
            viewBox="0 0 16 16"
          >
            <path d="M11 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0" />
            <path
              fillRule="evenodd"
              d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8m8-7a7 7 0 0 0-5.468 11.37C3.242 11.226 4.805 10 8 10s4.757 1.225 5.468 2.37A7 7 0 0 0 8 1"
            />
          </svg>
        </div>

        <h3
          style={{
            color: "var(--text-primary, #f0f0f8)",
            fontSize: "1.2rem",
            fontWeight: 700,
            marginBottom: "8px",
          }}
        >
          Sign in to continue
        </h3>
        <p
          style={{
            color: "var(--text-secondary, #888)",
            fontSize: "0.85rem",
            marginBottom: "24px",
            lineHeight: 1.5,
          }}
        >
          Join Lumina to like videos, save favorites, and manage your account.
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <Link
            href="/login"
            onClick={() => setShow(false)}
            style={{
              display: "block",
              padding: "12px",
              borderRadius: "10px",
              background: "var(--accent)",
              color: "white",
              fontWeight: 600,
              fontSize: "0.95rem",
              textDecoration: "none",
              textAlign: "center",
            }}
          >
            Log In
          </Link>
          <Link
            href="/login"
            onClick={() => setShow(false)}
            style={{
              display: "block",
              padding: "12px",
              borderRadius: "10px",
              background: "transparent",
              border: "1px solid var(--glass-border, rgba(255,255,255,0.1))",
              color: "var(--text-primary, #f0f0f8)",
              fontWeight: 600,
              fontSize: "0.95rem",
              textDecoration: "none",
              textAlign: "center",
            }}
          >
            Sign Up
          </Link>
        </div>
      </div>
    </div>
  );
}
