import { useState } from 'react'

const ZONE_DEFS = [
  { id: 'front_bumper', label: 'Front Bumper', x: 5,  y: 8,   w: 100, h: 22 },
  { id: 'fender_fl',   label: 'Fender FL',    x: 5,  y: 30,  w: 20,  h: 68 },
  { id: 'hood',        label: 'Hood',          x: 25, y: 30,  w: 60,  h: 68 },
  { id: 'fender_fr',   label: 'Fender FR',    x: 85, y: 30,  w: 20,  h: 68 },
  { id: 'door_l',      label: 'Door (L)',      x: 5,  y: 98,  w: 20,  h: 55 },
  { id: 'roof',        label: 'Roof',          x: 25, y: 98,  w: 60,  h: 55 },
  { id: 'door_r',      label: 'Door (R)',      x: 85, y: 98,  w: 20,  h: 55 },
  { id: 'fender_rl',   label: 'Fender RL',    x: 5,  y: 153, w: 20,  h: 65 },
  { id: 'trunk',       label: 'Trunk',         x: 25, y: 153, w: 60,  h: 65 },
  { id: 'fender_rr',   label: 'Fender RR',    x: 85, y: 153, w: 20,  h: 65 },
  { id: 'rear_bumper', label: 'Rear Bumper',   x: 5,  y: 218, w: 100, h: 22 },
]

const BODY_PATH = 'M 20,8 L 90,8 Q 105,8 105,23 L 105,225 Q 105,240 90,240 L 20,240 Q 5,240 5,225 L 5,23 Q 5,8 20,8 Z'

export default function CarTopDiagram({ initialZones = [], onMarkersChange, readOnly = false }) {
  const [activeZones, setActiveZones] = useState(() => {
    const valid = initialZones.filter(z => typeof z === 'string')
    return new Set(valid)
  })

  const toggle = (id) => {
    if (readOnly) return
    setActiveZones(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      onMarkersChange?.([...next])
      return next
    })
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-center">
        <svg
          viewBox="0 0 110 248"
          className="w-full max-w-[200px]"
          style={{ touchAction: 'manipulation' }}
        >
          <defs>
            <clipPath id="car-top-clip">
              <path d={BODY_PATH} />
            </clipPath>
          </defs>

          {/* Car body base */}
          <path d={BODY_PATH} fill="#0f172a" />

          {/* Clickable zones */}
          <g clipPath="url(#car-top-clip)">
            {ZONE_DEFS.map(z => {
              const active = activeZones.has(z.id)
              return (
                <rect
                  key={z.id}
                  x={z.x} y={z.y} width={z.w} height={z.h}
                  fill={active ? 'rgba(239,68,68,0.28)' : 'transparent'}
                  stroke={active ? '#ef4444' : '#1e293b'}
                  strokeWidth={active ? 1 : 0.5}
                  onClick={() => toggle(z.id)}
                  style={{ cursor: readOnly ? 'default' : 'pointer', transition: 'fill 0.12s' }}
                />
              )
            })}
          </g>

          {/* Zone dividers */}
          <line x1="25" y1="30"  x2="25"  y2="218" stroke="#1e293b" strokeWidth="0.5" />
          <line x1="85" y1="30"  x2="85"  y2="218" stroke="#1e293b" strokeWidth="0.5" />
          <line x1="5"  y1="98"  x2="105" y2="98"  stroke="#1e293b" strokeWidth="0.5" />
          <line x1="5"  y1="153" x2="105" y2="153" stroke="#1e293b" strokeWidth="0.5" />

          {/* Windshields */}
          <path d="M 30,98 Q 55,91 80,98"  fill="none" stroke="#334155" strokeWidth="1" />
          <path d="M 30,153 Q 55,160 80,153" fill="none" stroke="#334155" strokeWidth="1" />

          {/* Cabin roof panel outline */}
          <rect x="30" y="103" width="50" height="45" rx="3" fill="none" stroke="#1e3a5f" strokeWidth="0.5" />

          {/* Wheel arch indicators */}
          <circle cx="15" cy="64"  r="8" fill="none" stroke="#1e3a5f" strokeWidth="0.75" strokeDasharray="2.5,2" />
          <circle cx="95" cy="64"  r="8" fill="none" stroke="#1e3a5f" strokeWidth="0.75" strokeDasharray="2.5,2" />
          <circle cx="15" cy="185" r="8" fill="none" stroke="#1e3a5f" strokeWidth="0.75" strokeDasharray="2.5,2" />
          <circle cx="95" cy="185" r="8" fill="none" stroke="#1e3a5f" strokeWidth="0.75" strokeDasharray="2.5,2" />

          {/* Car body outline on top */}
          <path d={BODY_PATH} fill="none" stroke="#475569" strokeWidth="1.5" />

          {/* Zone labels (wider zones only) */}
          <text x="55" y="69"  textAnchor="middle" fill="#334155" fontSize="6" fontFamily="sans-serif" pointerEvents="none">Hood</text>
          <text x="55" y="128" textAnchor="middle" fill="#334155" fontSize="6" fontFamily="sans-serif" pointerEvents="none">Roof</text>
          <text x="55" y="189" textAnchor="middle" fill="#334155" fontSize="6" fontFamily="sans-serif" pointerEvents="none">Trunk</text>
          <text x="55" y="20"  textAnchor="middle" fill="#334155" fontSize="5" fontFamily="sans-serif" pointerEvents="none">Front Bumper</text>
          <text x="55" y="231" textAnchor="middle" fill="#334155" fontSize="5" fontFamily="sans-serif" pointerEvents="none">Rear Bumper</text>

          {/* Front / Rear orientation */}
          <text x="55" y="5"   textAnchor="middle" fill="#475569" fontSize="3.5" fontFamily="sans-serif">▲ FRONT</text>
          <text x="55" y="247" textAnchor="middle" fill="#475569" fontSize="3.5" fontFamily="sans-serif">▼ REAR</text>
        </svg>
      </div>

      {activeZones.size > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {[...activeZones].map(id => {
            const z = ZONE_DEFS.find(d => d.id === id)
            return (
              <span
                key={id}
                className="flex items-center gap-1 rounded-full bg-red-500/15 border border-red-500/30 px-2.5 py-0.5 text-xs font-medium text-red-400"
              >
                {z?.label ?? id}
                {!readOnly && (
                  <button
                    onClick={() => toggle(id)}
                    className="ml-0.5 leading-none text-red-400/60 hover:text-red-400 text-sm"
                    aria-label={`Remove ${z?.label}`}
                  >
                    ×
                  </button>
                )}
              </span>
            )
          })}
        </div>
      )}

      {activeZones.size === 0 && !readOnly && (
        <p className="text-center text-xs text-slate-600 italic">Tap a zone to mark damage</p>
      )}
    </div>
  )
}
