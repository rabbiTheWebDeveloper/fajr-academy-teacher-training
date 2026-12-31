"use client";

export default function PrintButton({ icon, children }) {
  return (
    <button type="button" className="k-btn p lg" onClick={() => window.print()}>
      {icon}
      {children}
    </button>
  );
}
