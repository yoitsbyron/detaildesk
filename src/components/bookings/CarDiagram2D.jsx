import { useState, useRef, useCallback } from 'react'
import { X } from 'lucide-react'

// ── Constants ─────────────────────────────────────────────────────────────────
export const DAMAGE_TYPES = ['Scratch', 'Dent', 'Paint Chip', 'Crack', 'Stain', 'Other']

const PANEL_META = {
  top:       { label: 'Top',           vb: [0, 0, 112, 228] },
  front:     { label: 'Front',         vb: [0, 0, 130, 88]  },
  rear:      { label: 'Rear',          vb: [0, 0, 130, 88]  },
  driver:    { label: 'Driver Side',   vb: [0, 0, 244, 96]  },
  passenger: { label: 'Pass. Side',    vb: [0, 0, 244, 96]  },
}

// ── SVG path data ─────────────────────────────────────────────────────────────
// Shared style tokens
const C = {
  body:      { fill: 'rgba(15,35,90,0.28)',   stroke: '#3b82f6', strokeWidth: 1.6 },
  glass:     { fill: 'rgba(59,130,246,0.08)', stroke: '#1d4ed8', strokeWidth: 1   },
  seam:      { fill: 'none',                  stroke: '#1e3a8a', strokeWidth: 0.8, strokeDasharray: '4,3' },
  trim:      { fill: 'none',                  stroke: '#2563eb', strokeWidth: 0.9 },
  light:     { fill: 'rgba(147,197,253,0.12)', stroke: '#60a5fa', strokeWidth: 1  },
  taillight: { fill: 'rgba(248,113,113,0.18)', stroke: '#f87171', strokeWidth: 1  },
  wheel:     { fill: 'rgba(8,14,32,0.85)',    stroke: '#374151', strokeWidth: 1.4 },
  rim:       { fill: 'rgba(22,32,58,0.9)',    stroke: '#4b5563', strokeWidth: 1   },
  bed:       { fill: 'rgba(8,14,32,0.5)',     stroke: '#1e3a8a', strokeWidth: 1   },
}

// ── SEDAN ─────────────────────────────────────────────────────────────────────
function SedanTop() {
  return (
    <g>
      <path d="M 38,7 C 22,7 10,14 8,27 L 6,57 Q 1,66 1,76 Q 1,86 6,93 L 6,148 Q 1,155 1,165 Q 1,175 6,182 L 8,196 C 10,210 22,220 38,220 L 74,220 C 90,220 102,210 104,196 L 106,182 Q 111,175 111,165 Q 111,155 106,148 L 106,93 Q 111,86 111,76 Q 111,66 106,57 L 104,27 C 102,14 90,7 74,7 Z"
        {...C.body} />
      <path d="M 29,76 L 83,76 L 81,95 L 31,95 Z" {...C.glass} />
      <rect x="23" y="95" width="66" height="54" rx="3" {...C.glass} />
      <path d="M 29,149 L 83,149 L 81,168 L 31,168 Z" {...C.glass} />
      <line x1="8"  y1="119" x2="104" y2="119" {...C.seam} />
      <rect x="2"   y="79"   width="6"  height="5" rx="1" {...C.trim} />
      <rect x="104" y="79"   width="6"  height="5" rx="1" {...C.trim} />
    </g>
  )
}

function SedanFront() {
  return (
    <g>
      <path d="M 14,84 L 14,57 C 14,53 16,51 20,49 L 20,40 C 20,36 22,34 26,34 L 26,27 C 28,14 41,8 65,8 C 89,8 102,14 104,27 L 104,34 C 108,34 110,36 110,40 L 110,49 C 114,51 116,53 116,57 L 116,84 Z"
        {...C.body} />
      <path d="M 30,27 L 100,27 L 106,14 L 24,14 Z" {...C.glass} />
      <path d="M 24,14 L 106,14 L 104,8 L 26,8 Z" {...C.body} strokeWidth={1} />
      <path d="M 16,36 L 28,34 L 28,46 L 16,48 Z" {...C.light} />
      <path d="M 102,34 L 114,36 L 114,48 L 102,46 Z" {...C.light} />
      <rect x="44" y="49" width="42" height="13" rx="2" {...C.bed} />
      <line x1="58" y1="49" x2="58" y2="62" {...C.seam} strokeDasharray="0" />
      <line x1="72" y1="49" x2="72" y2="62" {...C.seam} strokeDasharray="0" />
      <circle cx="22"  cy="72" r="11" {...C.wheel} />
      <circle cx="22"  cy="72" r="5"  {...C.rim}   />
      <circle cx="108" cy="72" r="11" {...C.wheel} />
      <circle cx="108" cy="72" r="5"  {...C.rim}   />
    </g>
  )
}

function SedanRear() {
  return (
    <g>
      <path d="M 14,84 L 14,57 C 14,53 16,51 20,49 L 20,40 C 20,36 22,34 26,34 L 26,27 C 28,14 41,8 65,8 C 89,8 102,14 104,27 L 104,34 C 108,34 110,36 110,40 L 110,49 C 114,51 116,53 116,57 L 116,84 Z"
        {...C.body} />
      <path d="M 32,27 L 98,27 L 104,14 L 26,14 Z" {...C.glass} />
      <path d="M 26,14 L 104,14 L 102,8 L 28,8 Z" {...C.body} strokeWidth={1} />
      <path d="M 16,36 L 28,34 L 28,50 L 16,52 Z" {...C.taillight} />
      <path d="M 102,34 L 114,36 L 114,52 L 102,50 Z" {...C.taillight} />
      <line x1="26" y1="34" x2="104" y2="34" {...C.seam} strokeDasharray="0" />
      <circle cx="24"  cy="72" r="4" fill="#ef4444" opacity="0.4" />
      <circle cx="106" cy="72" r="4" fill="#ef4444" opacity="0.4" />
      <circle cx="22"  cy="72" r="11" {...C.wheel} />
      <circle cx="22"  cy="72" r="5"  {...C.rim}   />
      <circle cx="108" cy="72" r="11" {...C.wheel} />
      <circle cx="108" cy="72" r="5"  {...C.rim}   />
    </g>
  )
}

function SedanSide({ mirror }) {
  const g = (
    <g>
      {/* Body silhouette */}
      <path d="M 18,88 C 10,88 6,82 6,72 C 6,62 10,54 16,50 L 32,44 Q 72,38 78,32 C 84,26 92,18 100,14 L 158,14 C 168,14 176,18 180,26 C 184,32 186,40 186,48 C 188,56 190,64 190,72 C 190,82 186,88 180,88 Z"
        {...C.body} />
      {/* Front window */}
      <path d="M 82,32 L 100,14 L 140,14 L 140,40 L 106,40 Z" {...C.glass} />
      {/* Rear window */}
      <path d="M 140,14 L 160,14 L 178,28 L 162,40 L 140,40 Z" {...C.glass} />
      {/* B-pillar seam */}
      <line x1="140" y1="14" x2="140" y2="64" {...C.seam} strokeDasharray="0" strokeWidth={1} />
      {/* Rocker seam */}
      <line x1="16" y1="64" x2="190" y2="64" {...C.seam} />
      {/* Hood crease */}
      <path d="M 18,64 L 18,54 L 76,40" fill="none" stroke="#1e3a8a" strokeWidth={0.8} />
      {/* Trunk line */}
      <line x1="180" y1="26" x2="180" y2="64" fill="none" stroke="#1e3a8a" strokeWidth={0.8} />
      {/* Mirror */}
      <path d="M 80,32 L 88,30 L 88,36 L 80,38 Z" {...C.trim} fill="rgba(15,35,90,0.4)" />
      {/* Front wheel */}
      <circle cx="52"  cy="74" r="22" fill="#080e1e" stroke="#0f1a3a" strokeWidth={3} />
      <circle cx="52"  cy="74" r="20" {...C.wheel} />
      <circle cx="52"  cy="74" r="9"  {...C.rim}   />
      {/* Rear wheel */}
      <circle cx="196" cy="74" r="22" fill="#080e1e" stroke="#0f1a3a" strokeWidth={3} />
      <circle cx="196" cy="74" r="20" {...C.wheel} />
      <circle cx="196" cy="74" r="9"  {...C.rim}   />
    </g>
  )
  if (!mirror) return g
  return <g transform="translate(244,0) scale(-1,1)">{g.props.children}</g>
}

// ── SUV ───────────────────────────────────────────────────────────────────────
function SUVTop() {
  return (
    <g>
      <path d="M 36,7 C 22,7 10,13 8,24 L 6,55 Q 1,63 1,73 Q 1,83 6,90 L 6,150 Q 1,158 1,168 Q 1,178 6,185 L 8,197 C 10,208 22,218 36,218 L 76,218 C 90,218 102,208 104,197 L 106,185 Q 111,178 111,168 Q 111,158 106,150 L 106,90 Q 111,83 111,73 Q 111,63 106,55 L 104,24 C 102,13 90,7 76,7 Z"
        {...C.body} />
      {/* Wider, more uniform cabin for SUV */}
      <path d="M 26,72 L 86,72 L 86,92 L 26,92 Z" {...C.glass} />
      <rect x="20" y="92" width="72" height="60" rx="2" {...C.glass} />
      <path d="M 26,152 L 86,152 L 86,170 L 26,170 Z" {...C.glass} />
      <line x1="8" y1="120" x2="104" y2="120" {...C.seam} />
      {/* Roof rails */}
      <line x1="22" y1="92" x2="22" y2="152" stroke="#1e3a8a" strokeWidth={1.5} />
      <line x1="90" y1="92" x2="90" y2="152" stroke="#1e3a8a" strokeWidth={1.5} />
      <rect x="2"   y="77" width="6"  height="6" rx="1" {...C.trim} />
      <rect x="104" y="77" width="6"  height="6" rx="1" {...C.trim} />
    </g>
  )
}

function SUVFront() {
  return (
    <g>
      {/* Taller, boxier body */}
      <path d="M 14,84 L 14,54 C 14,50 16,48 20,47 L 20,40 C 20,36 22,34 26,34 L 26,26 C 28,13 40,7 65,7 C 90,7 102,13 104,26 L 104,34 C 108,34 110,36 110,40 L 110,47 C 114,48 116,50 116,54 L 116,84 Z"
        {...C.body} />
      {/* More upright windshield */}
      <path d="M 28,26 L 102,26 L 108,14 L 22,14 Z" {...C.glass} />
      <path d="M 22,14 L 108,14 L 106,7 L 24,7 Z" {...C.body} strokeWidth={1} />
      {/* Wider headlights */}
      <path d="M 16,36 L 30,34 L 30,46 L 16,48 Z" {...C.light} />
      <path d="M 100,34 L 114,36 L 114,48 L 100,46 Z" {...C.light} />
      <rect x="40" y="47" width="50" height="14" rx="2" {...C.bed} />
      {/* Skid plate */}
      <rect x="20" y="62" width="90" height="6" rx="1" fill="rgba(15,25,60,0.4)" stroke="#1e3a8a" strokeWidth={0.8} />
      <circle cx="22"  cy="73" r="12" {...C.wheel} />
      <circle cx="22"  cy="73" r="5"  {...C.rim}   />
      <circle cx="108" cy="73" r="12" {...C.wheel} />
      <circle cx="108" cy="73" r="5"  {...C.rim}   />
    </g>
  )
}

function SUVRear() {
  return (
    <g>
      <path d="M 14,84 L 14,54 C 14,50 16,48 20,47 L 20,40 C 20,36 22,34 26,34 L 26,26 C 28,13 40,7 65,7 C 90,7 102,13 104,26 L 104,34 C 108,34 110,36 110,40 L 110,47 C 114,48 116,50 116,54 L 116,84 Z"
        {...C.body} />
      {/* Full-width rear glass */}
      <path d="M 28,26 L 102,26 L 108,14 L 22,14 Z" {...C.glass} />
      <path d="M 22,14 L 108,14 L 106,7 L 24,7 Z" {...C.body} strokeWidth={1} />
      {/* Full-width taillights */}
      <path d="M 16,36 L 34,34 L 34,50 L 16,52 Z" {...C.taillight} />
      <path d="M 96,34 L 114,36 L 114,52 L 96,50 Z" {...C.taillight} />
      <line x1="34" y1="34" x2="96" y2="34" {...C.seam} strokeDasharray="0" />
      <rect x="20" y="62" width="90" height="6" rx="1" fill="rgba(15,25,60,0.4)" stroke="#1e3a8a" strokeWidth={0.8} />
      <circle cx="22"  cy="73" r="12" {...C.wheel} />
      <circle cx="22"  cy="73" r="5"  {...C.rim}   />
      <circle cx="108" cy="73" r="12" {...C.wheel} />
      <circle cx="108" cy="73" r="5"  {...C.rim}   />
    </g>
  )
}

function SUVSide({ mirror }) {
  const g = (
    <g>
      <path d="M 18,88 C 10,88 6,82 6,72 C 6,62 10,54 14,50 L 28,46 Q 66,42 72,38 C 78,34 84,24 92,20 L 100,16 L 164,16 C 174,16 180,18 184,26 C 188,32 190,42 190,52 C 192,60 192,66 192,72 C 192,82 188,88 180,88 Z"
        {...C.body} />
      {/* Larger front window */}
      <path d="M 76,38 L 92,20 L 100,16 L 144,16 L 144,44 L 108,44 Z" {...C.glass} />
      {/* Larger rear window */}
      <path d="M 144,16 L 162,16 L 180,26 L 164,44 L 144,44 Z" {...C.glass} />
      {/* B-pillar */}
      <line x1="144" y1="16" x2="144" y2="68" fill="none" stroke="#1e3a8a" strokeWidth={1.2} />
      {/* Rocker */}
      <line x1="14" y1="68" x2="192" y2="68" {...C.seam} />
      {/* Hood line */}
      <path d="M 14,64 L 14,52 L 70,44" fill="none" stroke="#1e3a8a" strokeWidth={0.8} />
      {/* Mirror */}
      <path d="M 74,38 L 82,36 L 82,42 L 74,44 Z" {...C.trim} fill="rgba(15,35,90,0.4)" />
      {/* Roof rack lines */}
      <line x1="100" y1="16" x2="164" y2="16" stroke="#2563eb" strokeWidth={1.8} />
      <circle cx="52"  cy="74" r="22" fill="#080e1e" stroke="#0f1a3a" strokeWidth={3} />
      <circle cx="52"  cy="74" r="20" {...C.wheel} />
      <circle cx="52"  cy="74" r="9"  {...C.rim}   />
      <circle cx="196" cy="74" r="22" fill="#080e1e" stroke="#0f1a3a" strokeWidth={3} />
      <circle cx="196" cy="74" r="20" {...C.wheel} />
      <circle cx="196" cy="74" r="9"  {...C.rim}   />
    </g>
  )
  if (!mirror) return g
  return <g transform="translate(244,0) scale(-1,1)">{g.props.children}</g>
}

// ── TRUCK ─────────────────────────────────────────────────────────────────────
function TruckTop() {
  return (
    <g>
      {/* Cab (front section ~y 7-115) */}
      <path d="M 36,7 C 22,7 10,13 8,24 L 6,55 Q 1,63 1,73 Q 1,83 6,90 L 6,115 L 106,115 L 106,90 Q 111,83 111,73 Q 111,63 106,55 L 104,24 C 102,13 90,7 76,7 Z"
        {...C.body} />
      {/* Cab windshield */}
      <path d="M 26,68 L 86,68 L 84,86 L 28,86 Z" {...C.glass} />
      {/* Cab roof */}
      <rect x="20" y="86" width="72" height="28" rx="2" {...C.glass} />
      {/* Rear cab window (small) */}
      <path d="M 32,86 L 80,86 L 78,107 L 34,107 Z" {...C.glass} />
      <rect x="2"   y="71" width="6" height="6" rx="1" {...C.trim} />
      <rect x="104" y="71" width="6" height="6" rx="1" {...C.trim} />

      {/* Bed (rear section ~y 115-218) */}
      {/* Bed left rail */}
      <rect x="6"  y="115" width="14" height="103" rx="2" {...C.body} />
      {/* Bed right rail */}
      <rect x="92" y="115" width="14" height="103" rx="2" {...C.body} />
      {/* Tailgate */}
      <rect x="6" y="208" width="100" height="12" rx="2" {...C.body} />
      {/* Bed floor (open interior) */}
      <rect x="20" y="115" width="72" height="93" rx="0"
        fill="rgba(5,8,20,0.6)" stroke="#0f1a3a" strokeWidth={0.8} />
      {/* Bed cross line */}
      <line x1="20" y1="162" x2="92" y2="162" stroke="#0f1a3a" strokeWidth={0.8} strokeDasharray="5,4" />
    </g>
  )
}

function TruckFront() {
  return (
    <g>
      {/* Taller, more upright cab face */}
      <path d="M 14,84 L 14,52 C 14,48 16,46 20,45 L 20,38 C 20,34 22,32 26,32 L 26,26 C 28,13 40,7 65,7 C 90,7 102,13 104,26 L 104,32 C 108,32 110,34 110,38 L 110,45 C 114,46 116,48 116,52 L 116,84 Z"
        {...C.body} />
      {/* More upright windshield */}
      <path d="M 28,26 L 102,26 L 106,14 L 24,14 Z" {...C.glass} />
      <path d="M 24,14 L 106,14 L 104,7 L 26,7 Z" {...C.body} strokeWidth={1} />
      {/* Wider truck headlights */}
      <path d="M 16,34 L 30,32 L 30,44 L 16,46 Z" {...C.light} />
      <path d="M 100,32 L 114,34 L 114,46 L 100,44 Z" {...C.light} />
      {/* Large grille */}
      <rect x="36" y="44" width="58" height="16" rx="3" {...C.bed} />
      <line x1="56" y1="44" x2="56" y2="60" stroke="#1e3a8a" strokeWidth={0.8} />
      <line x1="74" y1="44" x2="74" y2="60" stroke="#1e3a8a" strokeWidth={0.8} />
      {/* Bull bar / lower bumper */}
      <rect x="18" y="60" width="94" height="8" rx="2" fill="rgba(20,30,70,0.4)" stroke="#1e3a8a" strokeWidth={0.8} />
      <circle cx="22"  cy="73" r="13" {...C.wheel} />
      <circle cx="22"  cy="73" r="6"  {...C.rim}   />
      <circle cx="108" cy="73" r="13" {...C.wheel} />
      <circle cx="108" cy="73" r="6"  {...C.rim}   />
    </g>
  )
}

function TruckRear() {
  return (
    <g>
      {/* Flat tailgate face */}
      <path d="M 16,84 L 16,28 C 18,14 40,7 65,7 C 90,7 112,14 114,28 L 114,84 Z"
        {...C.body} />
      {/* Tailgate lines */}
      <line x1="16" y1="34" x2="114" y2="34" {...C.seam} strokeDasharray="0" />
      {/* Step bumper */}
      <rect x="12" y="72" width="106" height="14" rx="2" {...C.body} />
      {/* Taillights */}
      <path d="M 16,14 L 34,14 L 34,34 L 16,34 Z" {...C.taillight} />
      <path d="M 96,14 L 114,14 L 114,34 L 96,34 Z" {...C.taillight} />
      {/* Tailgate badge area */}
      <rect x="44" y="46" width="42" height="16" rx="3" fill="rgba(10,18,50,0.5)" stroke="#1e3a8a" strokeWidth={0.8} />
      {/* License plate area */}
      <rect x="50" y="72" width="30" height="8" rx="1" fill="rgba(10,18,50,0.5)" stroke="#1e3a8a" strokeWidth={0.8} />
      <circle cx="22"  cy="73" r="13" {...C.wheel} />
      <circle cx="22"  cy="73" r="6"  {...C.rim}   />
      <circle cx="108" cy="73" r="13" {...C.wheel} />
      <circle cx="108" cy="73" r="6"  {...C.rim}   />
    </g>
  )
}

function TruckSide({ mirror }) {
  const g = (
    <g>
      {/* Cab body */}
      <path d="M 18,88 C 10,88 6,82 6,72 C 6,62 10,54 14,50 L 26,46 Q 60,42 66,38 C 72,34 78,24 84,20 L 92,16 L 144,16 C 152,16 156,20 158,26 L 160,34 L 160,64 L 14,64 Z"
        {...C.body} />
      {/* Truck window (single, wide) */}
      <path d="M 70,38 L 84,20 L 92,16 L 144,16 L 144,42 L 104,42 Z" {...C.glass} />
      {/* Cab rear wall */}
      <line x1="144" y1="16" x2="144" y2="64" fill="none" stroke="#2563eb" strokeWidth={1.5} />
      {/* Hood line */}
      <path d="M 14,60 L 14,50 L 64,42" fill="none" stroke="#1e3a8a" strokeWidth={0.8} />
      {/* Mirror */}
      <path d="M 66,38 L 74,36 L 74,42 L 66,44 Z" {...C.trim} fill="rgba(15,35,90,0.4)" />
      {/* Bed frame (rear of cab to tailgate) */}
      <rect x="160" y="34" width="68" height="6" rx="1" {...C.body} />
      {/* Bed left wall (side panel) */}
      <path d="M 158,34 L 228,34 L 228,64 L 158,64 Z"
        fill="rgba(8,14,32,0.4)" stroke="#2563eb" strokeWidth={1.4} />
      {/* Bed interior */}
      <rect x="160" y="36" width="66" height="26" fill="rgba(5,8,20,0.5)" stroke="none" />
      {/* Bed cross ribs */}
      <line x1="185" y1="36" x2="185" y2="62" stroke="#0f1a3a" strokeWidth={0.8} />
      <line x1="210" y1="36" x2="210" y2="62" stroke="#0f1a3a" strokeWidth={0.8} />
      {/* Rocker panel */}
      <rect x="14" y="64" width="214" height="6" rx="1" fill="rgba(15,25,60,0.3)" stroke="#1e3a8a" strokeWidth={0.8} />
      {/* Front wheel */}
      <circle cx="52"  cy="74" r="22" fill="#080e1e" stroke="#0f1a3a" strokeWidth={3} />
      <circle cx="52"  cy="74" r="20" {...C.wheel} />
      <circle cx="52"  cy="74" r="10" {...C.rim}   />
      {/* Rear wheel (dual-rear visual hint) */}
      <circle cx="196" cy="74" r="22" fill="#080e1e" stroke="#0f1a3a" strokeWidth={3} />
      <circle cx="196" cy="74" r="20" {...C.wheel} />
      <circle cx="196" cy="74" r="10" {...C.rim}   />
    </g>
  )
  if (!mirror) return g
  return <g transform="translate(244,0) scale(-1,1)">{g.props.children}</g>
}

// ── Panel SVG lookup ──────────────────────────────────────────────────────────
const PANEL_SVG = {
  sedan: {
    top:       <SedanTop />,
    front:     <SedanFront />,
    rear:      <SedanRear />,
    driver:    <SedanSide mirror={false} />,
    passenger: <SedanSide mirror={true}  />,
  },
  suv: {
    top:       <SUVTop />,
    front:     <SUVFront />,
    rear:      <SUVRear />,
    driver:    <SUVSide mirror={false} />,
    passenger: <SUVSide mirror={true}  />,
  },
  truck: {
    top:       <TruckTop />,
    front:     <TruckFront />,
    rear:      <TruckRear />,
    driver:    <TruckSide mirror={false} />,
    passenger: <TruckSide mirror={true}  />,
  },
}

// ── Type picker popup ─────────────────────────────────────────────────────────
const TYPE_COLORS = {
  'Scratch':    'text-sky-300    border-sky-500/40    bg-sky-500/10',
  'Dent':       'text-amber-300  border-amber-500/40  bg-amber-500/10',
  'Paint Chip': 'text-orange-300 border-orange-500/40 bg-orange-500/10',
  'Crack':      'text-red-300    border-red-500/40    bg-red-500/10',
  'Stain':      'text-purple-300 border-purple-500/40 bg-purple-500/10',
  'Other':      'text-slate-300  border-slate-500/40  bg-slate-500/10',
}

function TypePicker({ x, y, onPick, onCancel }) {
  const above = y > 55
  return (
    <div
      className="absolute z-20 w-44 rounded-xl border border-white/10 bg-[#0f1520] shadow-2xl shadow-black/60"
      style={{
        left: `${Math.min(Math.max(x, 5), 58)}%`,
        [above ? 'bottom' : 'top']: above ? `${100 - y + 2}%` : `${y + 2}%`,
      }}
      onClick={e => e.stopPropagation()}
    >
      <p className="px-3 pt-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
        Damage Type
      </p>
      <div className="px-2 pb-2 grid grid-cols-2 gap-1">
        {DAMAGE_TYPES.map(t => (
          <button
            key={t}
            onClick={() => onPick(t)}
            className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors ${TYPE_COLORS[t]}`}
          >
            {t}
          </button>
        ))}
      </div>
      <button
        onClick={onCancel}
        className="w-full rounded-b-xl border-t border-white/5 py-2 text-[11px] text-slate-600 hover:text-slate-400 transition-colors"
      >
        Cancel
      </button>
    </div>
  )
}

// ── Single panel view ─────────────────────────────────────────────────────────
function PanelView({ panel, vehicleType, markers, pending, readOnly, onClick, onPick, onCancelPick }) {
  const meta     = PANEL_META[panel]
  const [, , vbW, vbH] = meta.vb
  const svgRef   = useRef(null)
  const panelMarkers = markers.filter(m => m.panel === panel)
  const isPending    = pending?.panel === panel

  const handleClick = useCallback((e) => {
    if (readOnly || isPending) return
    const svg  = svgRef.current
    if (!svg) return
    const pt   = svg.createSVGPoint()
    pt.x = e.clientX
    pt.y = e.clientY
    const svgPt = pt.matrixTransform(svg.getScreenCTM().inverse())
    const xPct  = (svgPt.x / vbW) * 100
    const yPct  = (svgPt.y / vbH) * 100
    onClick(panel, xPct, yPct)
  }, [readOnly, isPending, panel, vbW, vbH, onClick])

  return (
    <div className="relative">
      <p className="mb-1 text-center text-[10px] font-semibold uppercase tracking-wider text-slate-600">
        {meta.label}
      </p>
      <div className="relative rounded-xl overflow-hidden border border-white/8 bg-[#080d1a]">
        <svg
          ref={svgRef}
          viewBox={meta.vb.join(' ')}
          className={`w-full h-auto block select-none ${!readOnly && !isPending ? 'cursor-crosshair' : 'cursor-default'}`}
          onClick={handleClick}
        >
          {/* Car illustration */}
          {(PANEL_SVG[vehicleType] ?? PANEL_SVG.sedan)[panel]}

          {/* Pending marker (ghost) */}
          {isPending && (
            <g>
              <circle
                cx={(pending.x / 100) * vbW}
                cy={(pending.y / 100) * vbH}
                r="7" fill="none" stroke="#ef4444" strokeWidth="1.5" strokeDasharray="3,2"
                className="animate-pulse"
              />
            </g>
          )}

          {/* Placed markers */}
          {panelMarkers.map(m => (
            <g key={m.id} transform={`translate(${(m.x/100)*vbW},${(m.y/100)*vbH})`}>
              <circle r="7" fill="#ef4444" />
              <text
                textAnchor="middle" dominantBaseline="central"
                fontSize="7" fontWeight="bold" fill="white"
              >
                {m.number}
              </text>
            </g>
          ))}
        </svg>

        {/* Type picker overlay */}
        {isPending && (
          <TypePicker
            x={pending.x}
            y={pending.y}
            onPick={onPick}
            onCancel={onCancelPick}
          />
        )}
      </div>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────
export default function CarDiagram2D({ vehicleType = 'sedan', initialMarkers = [], onMarkersChange, readOnly = false }) {
  const [markers, setMarkers] = useState(() => {
    // Accept new-format 2D markers (have `panel`), ignore legacy 3D markers
    const valid = initialMarkers.filter(m => m.panel)
    return valid.map((m, i) => ({ ...m, number: i + 1 }))
  })
  const [pending, setPending] = useState(null) // { panel, x, y }
  const nextNum = useRef(markers.length + 1)

  const handlePanelClick = useCallback((panel, xPct, yPct) => {
    setPending({ panel, x: xPct, y: yPct })
  }, [])

  const handlePick = useCallback((type) => {
    if (!pending) return
    const marker = {
      id:     `m${Date.now()}`,
      panel:  pending.panel,
      x:      +pending.x.toFixed(2),
      y:      +pending.y.toFixed(2),
      type,
      number: nextNum.current++,
    }
    const updated = [...markers, marker]
    setMarkers(updated)
    onMarkersChange?.(updated)
    setPending(null)
  }, [pending, markers, onMarkersChange])

  const handleCancelPick = useCallback(() => setPending(null), [])

  const removeMarker = useCallback((id) => {
    const filtered   = markers.filter(m => m.id !== id)
    const renumbered = filtered.map((m, i) => ({ ...m, number: i + 1 }))
    nextNum.current  = renumbered.length + 1
    setMarkers(renumbered)
    onMarkersChange?.(renumbered)
  }, [markers, onMarkersChange])

  const panelProps = { vehicleType, markers, pending, readOnly, onClick: handlePanelClick, onPick: handlePick, onCancelPick: handleCancelPick }

  return (
    <div className="space-y-3">
      {/* Top view — full width */}
      <div className="mx-auto" style={{ maxWidth: 260 }}>
        <PanelView panel="top" {...panelProps} />
      </div>

      {/* Front + Rear */}
      <div className="grid grid-cols-2 gap-2">
        <PanelView panel="front" {...panelProps} />
        <PanelView panel="rear"  {...panelProps} />
      </div>

      {/* Driver + Passenger */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <PanelView panel="driver"    {...panelProps} />
        <PanelView panel="passenger" {...panelProps} />
      </div>

      {/* Marker list */}
      {markers.length > 0 && (
        <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3 space-y-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-600 mb-2">
            Damage Markers
          </p>
          {markers.map(m => (
            <div key={m.id} className="flex items-center gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
                {m.number}
              </span>
              <span className="flex-1 text-xs text-slate-400">
                <span className="text-slate-300">{PANEL_META[m.panel]?.label}</span>
                {' · '}
                <span className={TYPE_COLORS[m.type]?.split(' ')[0]}>{m.type}</span>
              </span>
              {!readOnly && (
                <button
                  onClick={() => removeMarker(m.id)}
                  className="shrink-0 rounded-md p-1 text-slate-600 hover:bg-red-500/10 hover:text-red-400 transition-colors"
                >
                  <X size={11} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      {markers.length === 0 && !readOnly && (
        <p className="text-center text-xs text-slate-600 italic">
          Tap any panel to mark damage
        </p>
      )}
    </div>
  )
}
