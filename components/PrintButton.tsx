'use client'

export default function PrintButton() {
  return <button type="button" className="ph-btn ph-btn-secondary print:hidden" onClick={() => window.print()}>Print record</button>
}
